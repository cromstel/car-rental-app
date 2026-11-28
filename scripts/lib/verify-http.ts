/**
 * Shared HTTP client for verification scripts.
 *
 * Provides a fetch wrapper with:
 * - Automatic cookie jar management (session persistence)
 * - Origin header for Better Auth (MISSING_OR_NULL_ORIGIN protection)
 * - JSON content-type by default
 * - Manual redirect handling
 *
 * Two modes:
 * - Shared jar (default): single cookie jar for the script's lifetime
 * - Isolated jar (sharedJar: false): fresh jar per client instance —
 *   used when testing multiple concurrent sessions (e.g., ownership tests)
 */

import 'dotenv/config';

export interface HttpClient {
  call: (path: string, init?: RequestInit) => Promise<Response>;
  jar: Map<string, string>;
}

export function createHttpClient(baseUrl: string, options?: { sharedJar?: boolean }): HttpClient {
  const jar = options?.sharedJar !== false ? new Map<string, string>() : new Map<string, string>();

  const cookieHeader = () =>
    [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

  const call = async (path: string, init: RequestInit = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        // Better Auth rejects state-changing calls without an Origin
        // (MISSING_OR_NULL_ORIGIN) — the browser always sends one.
        Origin: baseUrl,
        ...(jar.size ? { Cookie: cookieHeader() } : {}),
        ...(init.headers ?? {}),
      },
    });

    response.headers.getSetCookie?.().forEach((raw) => {
      const [pair] = raw.split(';');
      const index = pair.indexOf('=');
      jar.set(pair.slice(0, index), pair.slice(index + 1));
    });

    return response;
  };

  return { call, jar };
}

export function createSharedHttpClient(baseUrl: string): HttpClient {
  return createHttpClient(baseUrl, { sharedJar: true });
}

export function createIsolatedHttpClient(baseUrl: string): HttpClient {
  return createHttpClient(baseUrl, { sharedJar: false });
}
