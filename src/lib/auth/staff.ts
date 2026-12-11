import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createAuthMiddleware, APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { twoFactor } from 'better-auth/plugins';

import { prisma } from '@/lib/db/prisma';
import { assertNotLockedOut, recordLoginAttempt } from '@/lib/auth/account-lockout';
import { STAFF_COOKIE_PREFIX } from '@/lib/auth/cookies';
import { sendEmail } from '@/lib/notifications/email';

/**
 * Better Auth instance for the STAFF/ADMIN realm — PRD §5, §6.1. Every
 * internal role (Staff through Administrator) authenticates through this
 * instance; mounted at /api/auth/staff/*. Deliberately separate from
 * lib/auth/customer.ts — different rules apply (password + MFA always,
 * no passwordless OTP, no self-registration).
 *
 * MFA is "mandatory, non-skippable" per IMPLEMENT.md §12 — Better Auth's
 * twoFactor plugin only knows "enabled/disabled," not "mandatory," so the
 * mandate is enforced at the application layer: every (admin) Server
 * Component / route handler must independently confirm
 * `session.user.twoFactorEnabled === true` before rendering/acting (same
 * "never rely on one gate alone" principle as CVE-2025-29927, IMPLEMENT.md
 * §12) — see lib/auth/require-staff-session.ts. A staff account with MFA
 * not yet enrolled can authenticate but is redirected straight to
 * enrollment and nowhere else.
 *
 * UNVERIFIED IN THIS SESSION — same caveat as customer.ts: `prisma
 * generate` never ran here (no network path to Prisma's engine CDN in
 * this sandbox), so this has not been exercised end-to-end. See
 * PROGRESS.md.
 */
const findStaffLockState = (email: string) =>
  prisma.user.findUnique({
    where: { email },
    select: { id: true, failedLoginAttempts: true, lockedUntil: true },
  });

const updateStaffLockState = (
  id: string,
  data: { failedLoginAttempts: number; lockedUntil: Date | null },
) => prisma.user.update({ where: { id }, data });

export const staffAuth = betterAuth({
  appName: 'CIT Car Rentals — Staff',
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3030',
  basePath: '/api/auth/staff',
  database: prismaAdapter(prisma, { provider: 'sqlite' }),

  trustedOrigins: [
    ...(process.env.NODE_ENV !== 'production'
      ? [
          'http://192.168.*.*:3030',
          'https://192.168.*.*:3030',
          'http://10.*.*.*:3030',
          'https://10.*.*.*:3030',
          'http://172.16.*.*:3030',
          'https://172.16.*.*:3030',
        ]
      : []),
  ],

  advanced: {
    // MUST differ from the customer realm's prefix. Better Auth defaults
    // every instance to `better-auth`, so two instances on one domain both
    // write a cookie called `better-auth.session_token` and silently
    // overwrite each other: a customer signing in would clobber a staff
    // session, and the staff instance would then try to validate a
    // customer's token against StaffSession, fail, and bounce the user to
    // /admin/login in a loop that looks like "login is broken" rather than
    // a cookie collision. Distinct prefixes keep the two realms genuinely
    // independent, which is the whole point of running two instances
    // (see this file's header and PROGRESS.md).
    cookiePrefix: STAFF_COOKIE_PREFIX,
    // `Lax` blocks cross-site POSTs — the CSRF vector these routes care
    // about — while still allowing top-level navigations back from payment
    // providers (Paystack) to carry the session cookie. Better Auth still
    // runs its own origin-check middleware against `trustedOrigins`, so
    // this is belt-and-braces rather than a replacement for it.
    defaultCookieAttributes: {
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
    },
  },

  user: {
    modelName: 'user',
    fields: {
      email: 'email',
      emailVerified: 'emailVerified',
      name: 'fullName',
      // Kept for the core model's benefit; the remap that actually
      // matters for this field is on the twoFactor plugin below.
      twoFactorEnabled: 'mfaEnabled',
    },
    additionalFields: {
      role: { type: 'string', input: false },
      department: { type: 'string', input: false },
      branchId: { type: 'string', required: false, input: false },
      image: { type: 'string', required: false, input: false },
    },
  },
  session: {
    modelName: 'staffSession',
    fields: { userId: 'userId' },
  },
  account: {
    modelName: 'staffAccount',
    fields: { userId: 'userId', issuer: 'issuer' },
  },
  verification: {
    modelName: 'staffVerificationToken',
  },

  emailAndPassword: {
    enabled: true,
    disableSignUp: true, // staff accounts are provisioned by an Administrator only — PRD §5, never self-service
    minPasswordLength: 6,
    requireEmailVerification: false, // internal accounts are provisioned pre-verified (User.emailVerified defaults true)
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        template: 'password-reset-staff',
        data: { resetUrl: url },
      });
    },
    resetPasswordTokenExpiresIn: 15 * 60,
  },

  plugins: [
    twoFactor({
      issuer: 'CIT Car Rentals',
      // `twoFactorEnabled` is declared by the twoFactor PLUGIN, not by
      // Better Auth's core user model, so the core `user.fields` remap
      // above does not reach it — the remap has to be repeated here or
      // the plugin writes a `twoFactorEnabled` column that does not
      // exist. Without this, completing MFA enrollment failed with a
      // PrismaClientValidationError 500 and `mfaEnabled` was never set,
      // so a staff member could never get past /admin/mfa-setup.
      schema: {
        user: { fields: { twoFactorEnabled: 'mfaEnabled' } },
        twoFactor: { modelName: 'staffTwoFactor', fields: { userId: 'userId' } },
      },
      // No otpOptions here — staff MFA is TOTP-only (an authenticator app),
      // never email/SMS OTP, since it must not be skippable via a channel
      // an attacker who already compromised the mailbox could also read.
    }),
    nextCookies(),
  ],

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;
      const body = ctx.body as Record<string, unknown> | undefined;
      const email = body?.email as string | undefined;
      if (!email) return;
      // Deactivation (POST /api/users/[id]/toggle-active, Administrator
      // only) has to actually block sign-in here, not just hide the
      // account from a list — otherwise "deactivate" is a label with no
      // effect and a departed staff member's credential keeps working.
      const account = await prisma.user.findUnique({ where: { email }, select: { active: true } });
      if (account && !account.active) {
        throw new APIError('FORBIDDEN', { message: 'This account has been deactivated.' });
      }
      try {
        await assertNotLockedOut(findStaffLockState, email);
      } catch (err) {
        if (err instanceof Error && err.name === 'AccountLockedError') {
          throw new APIError('TOO_MANY_REQUESTS', { message: err.message });
        }
        throw err;
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;
      const body = ctx.body as Record<string, unknown> | undefined;
      const email = body?.email as string | undefined;
      if (!email) return;
      const succeeded = Boolean(ctx.context.newSession);
      await recordLoginAttempt(findStaffLockState, updateStaffLockState, email, succeeded);
    }),
  },
});
