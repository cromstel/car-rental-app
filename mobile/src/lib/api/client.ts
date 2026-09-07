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

/** Thrown by `apiJson`, carrying the HTTP status so callers can branch on it. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * `apiFetch` + JSON + error unwrapping, in one place.
 *
 * Surfaces the SERVER'S OWN message rather than a generic failure string:
 * these routes refuse with specific, useful reasons ("Live tracking is only
 * available while a rental is active", an eligibility refusal, a 409 on a
 * double-booked vehicle), and flattening those into "Request failed" throws
 * away the only part the customer can act on.
 */
export const apiJson = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await apiFetch(path, init);

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: unknown };
    const message =
      typeof body.error === 'string' ? body.error : `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
};
