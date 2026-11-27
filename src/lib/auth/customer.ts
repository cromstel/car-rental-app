import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { expo } from '@better-auth/expo';
import { nextCookies } from 'better-auth/next-js';
import { APIError } from 'better-auth/api';
import { createAuthMiddleware } from 'better-auth/api';
import { prisma } from '@/lib/db/prisma';
import { assertNotLockedOut, recordLoginAttempt } from './account-lockout';

const findCustomerLockState = (email: string) =>
  prisma.customer.findUnique({
    where: { email },
    select: { id: true, failedLoginAttempts: true, lockedUntil: true },
  });

const updateCustomerLockState = (
  id: string,
  data: { failedLoginAttempts: number; lockedUntil: Date | null },
) =>
  prisma.customer.update({
    where: { id },
    data,
  });

/**
 * Customer authentication realm (Better Auth instance #1) — IMPLEMENT.md §2,
 * CLAUDE.md.
 *
 * Maps to `Customer` table via Better Auth's `user.modelName` option.
 * Independent cookie prefix (`better-auth.customer-session`) and separate
 * tables (`CustomerSession`, `CustomerAccount`, `CustomerVerificationToken`,
 * `CustomerTwoFactor`) so staff and customer sessions never mix.
 */
export const customerAuth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'sqlite',
  }),

  // Map Better Auth's abstract 'user' / 'session' / 'account' / 'verification' /
  // 'twoFactor' tables onto our prefixed Customer realm schema models.
  user: {
    modelName: 'Customer',
    additionalFields: {
      dateOfBirth: { type: 'date', required: true },
      phone: { type: 'string', required: true },
      residentialAddress: { type: 'string', required: true },
      ghanaPostGpsCode: { type: 'string', required: true },
      idType: { type: 'string', required: true },
      idNumber: { type: 'string', required: true },
      licenseNumber: { type: 'string', required: true },
      licenseExpiry: { type: 'date', required: true },
    },
  },
  session: {
    modelName: 'CustomerSession',
  },
  account: {
    modelName: 'CustomerAccount',
  },
  verification: {
    modelName: 'CustomerVerificationToken',
  },
  twoFactor: {
    modelName: 'CustomerTwoFactor',
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
  },

  // Separate session cookie namespace so customer and staff tokens cannot collide.
  advanced: {
    cookiePrefix: 'cit-customer',
  },

  plugins: [
    // Expo plugin configures Better Auth to accept Bearer tokens alongside
    // cookies, allowing our Expo React Native mobile app to authenticate
    // carrying Better Auth's Expo-client headers.
    expo(),
    nextCookies(), // must stay last, per Better Auth's own docs
  ],

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;
      const body = ctx.body as Record<string, unknown> | undefined;
      const email = typeof body?.email === 'string' ? body.email : undefined;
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
      const email = typeof body?.email === 'string' ? body.email : undefined;
      if (!email) return;
      const succeeded = Boolean(ctx.context.newSession);
      await recordLoginAttempt(findCustomerLockState, updateCustomerLockState, email, succeeded);
    }),
  },
});
