import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { APIError } from 'better-auth/api';
import { createAuthMiddleware } from 'better-auth/api';
import { prisma } from '@/lib/db/prisma';
import { assertNotLockedOut, recordLoginAttempt } from './account-lockout';

const findStaffLockState = (email: string) =>
  prisma.user.findUnique({
    where: { email },
    select: { id: true, failedLoginAttempts: true, lockedUntil: true },
  });

const updateStaffLockState = (
  id: string,
  data: { failedLoginAttempts: number; lockedUntil: Date | null },
) =>
  prisma.user.update({
    where: { id },
    data,
  });

/**
 * Staff/Admin authentication realm (Better Auth instance #2) — IMPLEMENT.md
 * §2, CLAUDE.md.
 *
 * Maps to `User` table via Better Auth's `user.modelName` option.
 * Independent cookie prefix (`cit-staff`) and separate tables
 * (`StaffSession`, `StaffAccount`, `StaffVerificationToken`, `StaffTwoFactor`)
 * so staff and customer sessions never mix.
 */
export const staffAuth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'sqlite',
  }),

  user: {
    modelName: 'User',
  },
  session: {
    modelName: 'StaffSession',
  },
  account: {
    modelName: 'StaffAccount',
  },
  verification: {
    modelName: 'StaffVerificationToken',
  },
  twoFactor: {
    modelName: 'StaffTwoFactor',
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Staff accounts pre-verified by admin
  },

  advanced: {
    cookiePrefix: 'cit-staff',
  },

  plugins: [
    nextCookies(),
  ],

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;
      const body = ctx.body as Record<string, unknown> | undefined;
      const email = typeof body?.email === 'string' ? body.email : undefined;
      if (!email) return;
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
      const email = typeof body?.email === 'string' ? body.email : undefined;
      if (!email) return;
      const succeeded = Boolean(ctx.context.newSession);
      await recordLoginAttempt(findStaffLockState, updateStaffLockState, email, succeeded);
    }),
  },
});
