import { createAuthClient } from 'better-auth/react';
import { emailOTPClient, twoFactorClient } from 'better-auth/client/plugins';

/**
 * Browser-side Better Auth clients — one per realm, matching the two
 * server instances in lib/auth/customer.ts / lib/auth/staff.ts. Login
 * (email+password, no extra domain fields) goes straight through these;
 * registration does NOT — see app/api/customers/register/route.ts for why
 * (Better Auth's sign-up only knows about auth fields, not the KYC/profile
 * fields PRD §6.1 also collects at registration).
 */
export const customerAuthClient = createAuthClient({
  basePath: '/api/auth/customer',
  plugins: [emailOTPClient(), twoFactorClient()],
});

export const staffAuthClient = createAuthClient({
  basePath: '/api/auth/staff',
  plugins: [twoFactorClient()],
});
