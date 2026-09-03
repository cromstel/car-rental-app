import { createAuthClient } from 'better-auth/react';
import { expoClient } from '@better-auth/expo/client';
import { emailOTPClient, twoFactorClient } from 'better-auth/client/plugins';
import * as SecureStore from 'expo-secure-store';

/**
 * Better Auth client for the customer realm, bridged for React Native via
 * @better-auth/expo. Mirrors src/lib/auth/client.ts's customerAuthClient
 * on the web side (same plugin set — emailOTP + twoFactor — since it's the
 * same server instance, src/lib/auth/customer.ts), with expoClient added
 * for session storage: RN has no cookie jar, so the Expo plugin issues a
 * bearer token this stores via expo-secure-store instead.
 */
export const customerAuthClient = createAuthClient({
  baseURL: process.env.EXPO_PUBLIC_API_BASE_URL,
  basePath: '/api/auth/customer',
  plugins: [
    expoClient({
      scheme: 'citcarrentals',
      storagePrefix: 'citcarrentals',
      storage: SecureStore,
    }),
    emailOTPClient(),
    twoFactorClient(),
  ],
});
