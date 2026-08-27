import { NextResponse, type NextRequest } from 'next/server';

/**
 * Next.js 16 renamed `middleware.ts` to `proxy.ts` (functionality
 * unchanged — see node_modules/next/dist/docs/01-app/api-reference/
 * file-conventions/proxy.md, generated into this project's own AGENTS.md
 * by `next dev`). IMPLEMENT.md §2 names this file `middleware.ts`; it is
 * `proxy.ts` here to match the framework version actually installed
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
const CUSTOMER_AUTH_COOKIE_HINT = 'better-auth.session_token';

export const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;

  // Optimistic-only redirect for a clearly logged-out visitor hitting an
  // admin route — a real gate still runs server-side per request
  // (requireStaffSession). This just avoids rendering a flash of admin UI.
  if (pathname.startsWith(ADMIN_PREFIX) && pathname !== `${ADMIN_PREFIX}/login`) {
    const hasSessionCookie = request.cookies.has(CUSTOMER_AUTH_COOKIE_HINT);
    if (!hasSessionCookie) {
      return NextResponse.redirect(new URL(`${ADMIN_PREFIX}/login`, request.url));
    }
  }

  return NextResponse.next();
};

export const config = {
  matcher: [
    /*
     * Skip static assets and Next internals — run on everything else so
     * rate-limiting (added in lib/redis once wired, IMPLEMENT.md §10) can
     * apply broadly without re-declaring every API path here.
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
