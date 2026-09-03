import { customerAuthClient } from '@/lib/auth/client';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

/**
 * Calls this app's own REST routes (bookings, payments, SOS, etc.) — NOT
 * Better Auth's own /api/auth/customer/* endpoints, which the Expo client
 * plugin already handles token attachment for automatically.
 *
 * Better Auth's Expo integration stores the session as a bearer token via
 * expo-secure-store (no cookie jar in React Native); the rest of this
 * app's routes still read the session via Better Auth's own cookie-based
 * getSession() server-side, so the documented bridge is to read the
 * client's cookie representation and forward it manually. `credentials:
 * 'omit'` is required alongside this — letting fetch's own credential
 * handling run too would conflict with the header set here.
 */
export const apiFetch = async (path: string, init: RequestInit = {}): Promise<Response> => {
  const cookies = await customerAuthClient.getCookie();
  return fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookies,
      ...(init.headers ?? {}),
    },
  });
};
