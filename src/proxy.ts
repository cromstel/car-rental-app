import { NextResponse, type NextRequest } from 'next/server';

import { STAFF_SESSION_COOKIE } from '@/lib/auth/cookies';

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
  `${ADMIN_PREFIX}/login`,
  `${ADMIN_PREFIX}/mfa-setup`,
  `${ADMIN_PREFIX}/unauthorized`,
]);

export const proxy = (request: NextRequest) => {
  const { pathname } = request.nextUrl;

  // Optimistic-only redirect for a clearly logged-out visitor hitting an
  // admin route — a real gate still runs server-side per request
  // (requireStaffSession). This just avoids rendering a flash of admin UI.
  if (pathname.startsWith(ADMIN_PREFIX) && !PUBLIC_ADMIN_PATHS.has(pathname)) {
    // Better Auth may write the cookie host-prefixed (`__Secure-…`) over
    // HTTPS in production, so check both spellings — matching only the
    // bare name would redirect every authenticated staff user straight
    // back to the login page in production while working fine in dev.
    const hasStaffSession =
      request.cookies.has(STAFF_SESSION_COOKIE) ||
      request.cookies.has(`__Secure-${STAFF_SESSION_COOKIE}`);
    if (!hasStaffSession) {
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
