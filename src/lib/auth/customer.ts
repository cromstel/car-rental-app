import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createAuthMiddleware, APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, twoFactor } from 'better-auth/plugins';
import { expo } from '@better-auth/expo';

import { prisma } from '@/lib/db/prisma';
import { assertNotLockedOut, recordLoginAttempt } from '@/lib/auth/account-lockout';
import { CUSTOMER_COOKIE_PREFIX } from '@/lib/auth/cookies';
import { sendEmail } from '@/lib/notifications/email';
import { sendSms } from '@/lib/notifications/sms';

const findCustomerLockState = (email: string) =>
  prisma.customer.findUnique({
    where: { email },
    select: { id: true, failedLoginAttempts: true, lockedUntil: true },
  });

const updateCustomerLockState = (
  id: string,
  data: { failedLoginAttempts: number; lockedUntil: Date | null },
) => prisma.customer.update({ where: { id }, data });

/**
 * Better Auth instance for the CUSTOMER realm — PRD §6.1. Individual and
 * Corporate customers both authenticate through this instance; mounted at
 * /api/auth/customer/* (see src/app/api/auth/customer/[...all]/route.ts).
 *
 * Architecture note (flagged, see prisma/schema.prisma header and
 * PROGRESS.md): Better Auth normally owns one generic "user" table. This
 * system has two structurally different account universes (public
 * customers vs. internal staff), so we run two Better Auth instances, each
 * pointed at its own existing domain table via `user.modelName`/`fields`
 * rather than a third shadow identity table.
 *
 * UNVERIFIED IN THIS SESSION: this file could not be executed — the sandbox
 * this was written in has no network path to Prisma's engine CDN, so
 * `prisma generate` never ran and `@prisma/client` has no generated types
 * yet (see PROGRESS.md). Run `npm run db:generate && npm run db:migrate`
 * on a machine with normal internet access, then exercise register → OTP
 * verify → login end-to-end before trusting this config in production.
 */
export const customerAuth = betterAuth({
  appName: 'CIT Car Rentals',
  basePath: '/api/auth/customer',
  database: prismaAdapter(prisma, { provider: 'sqlite' }),

  // The mobile app's deep-link scheme (registered in mobile/app.json) plus
  // Expo's own dev-time schemes — needed for the expo() plugin's OAuth/
  // email-verification deep-link callback to be trusted. Web requests are
  // unaffected: Better Auth's own BETTER_AUTH_URL-based origin check still
  // applies to those independently of this list.
  trustedOrigins: [
    'citcarrentals://',
    ...(process.env.NODE_ENV !== 'production'
      ? ['exp://', 'exp://**', 'exp://192.168.*.*:*/**']
      : []),
  ],

  advanced: {
    // Distinct from the staff realm's `cit-staff` prefix — see the long
    // note in lib/auth/staff.ts for why sharing Better Auth's default
    // `better-auth` prefix across two instances on one domain is a real
    // session-clobbering bug rather than a cosmetic detail.
    cookiePrefix: CUSTOMER_COOKIE_PREFIX,
    // `Lax` (not `Strict`) blocks cross-site POSTs — the CSRF vector these
    // routes care about — while still allowing top-level navigations back
    // from payment providers (Paystack) to carry the session cookie. Better
    // Auth still runs its own origin-check middleware against
    // `trustedOrigins`, so this is belt-and-braces rather than a
    // replacement for it.
    defaultCookieAttributes: {
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
    },
  },

  user: {
    modelName: 'customer',
    fields: {
      email: 'email',
      emailVerified: 'emailVerified',
      name: 'fullName',
      image: 'image',
      // twoFactor plugin's flag lives directly on Customer.mfaEnabled —
      // one column, no duplicate "is MFA on" state (see schema.prisma).
      twoFactorEnabled: 'mfaEnabled',
    },
    additionalFields: {
      accountType: { type: 'string', input: false },
      verificationStatus: { type: 'string', input: false },
      firstName: { type: 'string', input: true },
      lastName: { type: 'string', input: true },
      // `input: true` below is load-bearing, not decorative: Customer has
      // eight NOT NULL columns with no schema default (dateOfBirth, phone,
      // residentialAddress, ghanaPostGpsCode, idType, idNumber,
      // licenseNumber, licenseExpiry). Better Auth's Prisma adapter calls
      // `customer.create()` with exactly the fields it knows about — core
      // fields plus any `additionalFields` — so leaving these at the
      // default `input: false` meant every `signUpEmail` call failed with
      // Prisma's "Argument `dateOfBirth` is missing" (wrapped by Better
      // Auth into a generic 422 FAILED_TO_CREATE_USER), and registration
      // had never actually succeeded end to end. `input: true` extends
      // Better Auth's own sign-up body schema to accept these fields, and
      // app/api/customers/register/route.ts passes them straight through
      // in the `signUpEmail` call rather than in the follow-up `.update()`
      // — which still exists for the optional fields (gender, nationality,
      // emergency contact, etc.) and the CorporateProfile nested create,
      // neither of which blocks the initial row from being created.
      dateOfBirth: { type: 'date', input: true },
      phone: { type: 'string', input: true },
      residentialAddress: { type: 'string', input: true },
      ghanaPostGpsCode: { type: 'string', input: true },
      idType: { type: 'string', input: true },
      idNumber: { type: 'string', input: true },
      licenseNumber: { type: 'string', input: true },
      licenseExpiry: { type: 'date', input: true },
    },
  },
  session: {
    modelName: 'customerSession',
    fields: { userId: 'customerId' },
  },
  account: {
    modelName: 'customerAccount',
    fields: { userId: 'customerId' },
  },
  verification: {
    modelName: 'customerVerificationToken',
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12, // PRD §6.1 — enforced again server-side beyond the Zod client check
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      // Time-limited, single-use link sent only to the verified email on
      // file (PRD §6.1) — Better Auth generates the token; we just deliver it.
      await sendEmail({
        to: user.email,
        template: 'password-reset',
        data: { resetUrl: url },
      });
    },
    resetPasswordTokenExpiresIn: 15 * 60, // 15 minutes, PRD §6.1
  },

  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        template: 'verify-email',
        data: { verifyUrl: url },
      });
    },
  },

  plugins: [
    // Passwordless OTP login for customers only (PRD §6.1) — never wired
    // into lib/auth/staff.ts, which always requires password + MFA.
    emailOTP({
      async sendVerificationOTP({ email, otp, type }) {
        if (type === 'sign-in') {
          await sendEmail({ to: email, template: 'otp-sign-in', data: { otp } });
        } else if (type === 'email-verification') {
          await sendEmail({ to: email, template: 'otp-verify-email', data: { otp } });
        } else {
          await sendEmail({ to: email, template: 'otp-password-reset', data: { otp } });
        }
      },
    }),
    // Optional for customers (PRD §6.1, §12) — TOTP compatible with
    // standard authenticator apps, satisfying IMPLEMENT.md §12's "otplib
    // or equivalent" via Better Auth's own built-in mechanism rather than
    // a second, hand-rolled TOTP implementation living beside it.
    twoFactor({
      issuer: 'CIT Car Rentals',
      // `twoFactorEnabled` is declared by the twoFactor PLUGIN, not by
      // Better Auth's core user model, so the core `user.fields` remap
      // above does not reach it — the remap has to be repeated here or
      // the plugin writes a `twoFactorEnabled` column that does not
      // exist. Without this, completing MFA enrollment failed with a
      // PrismaClientValidationError 500 and `mfaEnabled` was never set,
      // so a customer who opted into MFA could never finish enrolling.
      schema: {
        user: { fields: { twoFactorEnabled: 'mfaEnabled' } },
        // `userId: 'userId'` — deliberately the identity mapping, matching
        // lib/auth/staff.ts exactly. The plugin's field mapping is shared
        // process-wide across both auth instances, so a `customerId` remap
        // here leaked into StaffTwoFactor queries and broke staff MFA
        // enrollment outright. See the long note on model
        // CustomerTwoFactor in prisma/schema.prisma.
        twoFactor: { modelName: 'customerTwoFactor', fields: { userId: 'userId' } },
      },
      otpOptions: {
        async sendOTP({ user, otp }) {
          // Better Auth's `twoFactor` plugin types this callback's `user`
          // as its own fixed `UserWithTwoFactor` shape, which doesn't pick
          // up this config's `additionalFields` (declared above purely so
          // OTHER call sites — e.g. `getStaffSession`'s staff equivalent —
          // get a typed `phone`); the field is real on the underlying
          // Customer row regardless, so read it via an explicit cast here.
          const { phone } = user as unknown as { phone: string };
          await sendSms({ to: phone, template: 'mfa-otp', data: { otp } });
        },
      },
    }),
    // Mobile (Expo) session bridge — issues bearer tokens the RN app
    // stores via expo-secure-store, since RN has no browser cookie jar.
    // Web sessions are untouched: this plugin only activates for requests
    // carrying Better Auth's Expo-client headers.
    expo(),
    nextCookies(), // must stay last, per Better Auth's own docs
  ],

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;
      const body = ctx.body as Record<string, unknown> | undefined;
      const email = body?.email as string | undefined;
      if (!email) return;
      try {
        await assertNotLockedOut(findCustomerLockState, email);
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
      await recordLoginAttempt(findCustomerLockState, updateCustomerLockState, email, succeeded);
    }),
  },
});
