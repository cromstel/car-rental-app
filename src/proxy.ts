import { NextResponse, type NextRequest } from 'next/server';

import { STAFF_SESSION_COOKIE, CUSTOMER_SESSION_COOKIE } from '@/lib/auth/cookies';
import { checkRateLimit } from '@/lib/redis';

/**
 * Next.js 16 renamed `middleware.ts` to `proxy.ts` (functionality
 * unchanged — see node_modules/next/dist/docs/01-app/api-reference/
 * file-conventions/proxy.md, generated into this project's own AGENTS.md
 * by `next dev`). IMPLEMENT.md §2 names this file `middleware.ts`; it
 * is `proxy.ts` here to match the framework version actually installed
 * (PROGRESS.md documents this substitution).
 *
 * IMPLEMENT.md §12 / AGENT-INSTRUCTIONS.md §5 — this is a first-pass
 * filter and rate limiter ONLY, never the sole authorization gate
 * (CVE-2025-29927: middleware/proxy-only checks can be bypassed by
 * spoofing an internal header). Every route handler and Server Component
 * independently re-checks the session server-side — see
 * lib/auth/require-staff-session.ts for the staff realm.
 */

const ADMIN_PREFIX = '/admin';

// The STAFF realm's session cookie specifically — `cit-staff` is the
// advanced.cookiePrefix set in lib/auth/staff.ts (the name itself lives in
// lib/auth/cookies.ts so the proxy can never drift from the auth config).
// It must not be the customer realm's cookie: gating /admin/* on a
// customer session would let any signed-in customer past this filter
// (harmless on its own, since the real check re-runs server-side, but it
// makes this filter meaningless), and before the two realms were given
// distinct prefixes both wrote the same `better-auth.session_token` name,
// so this check could not tell them apart at all.

// Reachable without an existing staff session — these are the pages the
// server-side gates REDIRECT TO. `admin/(dashboard)/layout.tsx` keeps them
// as siblings of the protected group for the same reason; if this filter
// bounced them, `requireRole` sending a wrong-role user to
// /admin/unauthorized would land them back on /admin/login instead of the
// explanation, and a staff user who still needs to enrol MFA could never
// reach /admin/mfa-setup.
const PUBLIC_ADMIN_PATHS = new Set([
  `${ADMIN_PREFIX}/auth/login`,
  `${ADMIN_PREFIX}/auth/mfa-setup`,
  `${ADMIN_PREFIX}/unauthorized`,
]);

// Customer portal paths that don't require auth (login, register, verify, etc.)
const PUBLIC_CUSTOMER_PATHS = new Set([
  '/',
  '/about',
  '/faq',
  '/contact',
  '/safety',
  '/services',
  '/fleet',
  '/privacy',
  '/terms',
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/reset-password',
  '/verify',
  '/search', // Public search
  '/turnstile-embed', // Mobile registration flow uses this before sign-in
]);

// Helper to check if pathname matches public paths or dynamic fleet category routes
function isPublicCustomerPath(pathname: string): boolean {
  if (PUBLIC_CUSTOMER_PATHS.has(pathname)) return true;
  if (pathname.startsWith('/fleet/category/')) return true;
  return false;
}

// Rate limit configs
const RATE_LIMITS = {
  // Auth endpoints
  login: { limit: 10, window: 60 * 15 }, // 10 attempts per 15 min
  register: { limit: 5, window: 60 * 15 }, // 5 attempts per 15 min
  // Booking & payment
  booking: { limit: 30, window: 60 }, // 30 bookings per min
  payment: { limit: 20, window: 60 }, // 20 payments per min
  // Webhooks (generous, from known IPs)
  webhook: { limit: 1000, window: 60 },
  // API default
  api: { limit: 100, window: 60 },
} as const;

function getClientIp(request: NextRequest): string {
  // Check various headers for client IP (behind proxy)
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp;
  return 'unknown';
}

function getRateLimitKey(
  pathname: string,
  ip: string,
): { key: string; config: (typeof RATE_LIMITS)[keyof typeof RATE_LIMITS] } {
  // Auth routes
  if (pathname.startsWith('/api/auth/')) {
    if (pathname.includes('/sign-in/') || pathname.includes('/login')) {
      return { key: `auth:login:${ip}`, config: RATE_LIMITS.login };
    }
    if (pathname.includes('/sign-up/') || pathname.includes('/register')) {
      return { key: `auth:register:${ip}`, config: RATE_LIMITS.register };
    }
    return { key: `auth:other:${ip}`, config: RATE_LIMITS.api };
  }

  // Booking routes
  if (pathname.startsWith('/api/bookings') && !pathname.includes('/webhook')) {
    return { key: `booking:${ip}`, config: RATE_LIMITS.booking };
  }

  // Payment routes
  if (pathname.startsWith('/api/payments') || pathname.includes('/checkout')) {
    return { key: `payment:${ip}`, config: RATE_LIMITS.payment };
  }

  // Webhook routes
  if (pathname.includes('/webhook')) {
    return { key: `webhook:${ip}`, config: RATE_LIMITS.webhook };
  }

  // API default
  if (pathname.startsWith('/api/')) {
    return { key: `api:${ip}`, config: RATE_LIMITS.api };
  }

  return { key: `default:${ip}`, config: RATE_LIMITS.api };
}

function hasSessionCookie(request: NextRequest, cookieName: string): boolean {
  return request.cookies.has(cookieName) || request.cookies.has(`__Secure-${cookieName}`);
}

export const proxy = async (request: NextRequest) => {
  const { pathname } = request.nextUrl;
  const ip = getClientIp(request);

  // Apply rate limiting to all routes (with different configs)
  const { key, config } = getRateLimitKey(pathname, ip);
  try {
    const { allowed, remaining } = await checkRateLimit(key, config.limit, config.window);
    if (!allowed) {
      return new NextResponse(
        JSON.stringify({
          code: 'RATE_LIMITED',
          message: 'Too many requests. Please try again later.',
          statusCode: 429,
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Limit': String(config.limit),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': String(Math.ceil(Date.now() / 1000) + config.window),
          },
        },
      );
    }
    // Add rate limit headers to successful responses
    const response = NextResponse.next();
    response.headers.set('X-RateLimit-Limit', String(config.limit));
    response.headers.set('X-RateLimit-Remaining', String(remaining));
    response.headers.set('X-RateLimit-Reset', String(Math.ceil(Date.now() / 1000) + config.window));
    response.headers.set('X-Request-ID', crypto.randomUUID());

    // Admin route protection (staff session required)
    if (pathname.startsWith(ADMIN_PREFIX) && !PUBLIC_ADMIN_PATHS.has(pathname)) {
      const hasStaffSession = hasSessionCookie(request, STAFF_SESSION_COOKIE);
      if (!hasStaffSession) {
        const redirectResponse = NextResponse.redirect(
          new URL(`${ADMIN_PREFIX}/auth/login`, request.url),
        );
        // Preserve rate limit headers on redirect
        redirectResponse.headers.set('X-RateLimit-Limit', String(config.limit));
        redirectResponse.headers.set('X-RateLimit-Remaining', String(remaining));
        redirectResponse.headers.set(
          'X-RateLimit-Reset',
          String(Math.ceil(Date.now() / 1000) + config.window),
        );
        redirectResponse.headers.set('X-Request-ID', crypto.randomUUID());
        return redirectResponse;
      }
      return response;
    }

    // Customer portal route protection (customer session required)
    // Note: Only applies to paths that require auth (not PUBLIC_CUSTOMER_PATHS)
    const isCustomerPortalPath =
      !pathname.startsWith('/api/') &&
      !pathname.startsWith('/admin/') &&
      !pathname.startsWith('/_next/');
    if (isCustomerPortalPath && !isPublicCustomerPath(pathname)) {
      const hasCustomerSession = hasSessionCookie(request, CUSTOMER_SESSION_COOKIE);
      if (!hasCustomerSession) {
        const loginUrl = new URL('/auth/login', request.url);
        loginUrl.searchParams.set('redirect', pathname);
        const redirectResponse = NextResponse.redirect(loginUrl);
        redirectResponse.headers.set('X-RateLimit-Limit', String(config.limit));
        redirectResponse.headers.set('X-RateLimit-Remaining', String(remaining));
        redirectResponse.headers.set(
          'X-RateLimit-Reset',
          String(Math.ceil(Date.now() / 1000) + config.window),
        );
        redirectResponse.headers.set('X-Request-ID', crypto.randomUUID());
        return redirectResponse;
      }
    }

    return response;
  } catch (error) {
    // On Redis error, allow request but log (fail-open for availability)
    // eslint-disable-next-line no-console -- intentional error logging
    console.error('Rate limit check failed:', error);
    const response = NextResponse.next();
    response.headers.set('X-Request-ID', crypto.randomUUID());
    return response;
  }
};

export const config = {
  matcher: [
    /*
     * Skip static assets and Next internals — run on everything else so
     * rate-limiting can apply broadly without re-declaring every API path here.
     */
    '/((?!_next/static|_next/image|favicon.ico|assets/).*)',
  ],
};
