/**
 * Auth realm cookie names — shared by the Better Auth configs (which set
 * `cookiePrefix`) and src/proxy.ts (which reads the session cookie to
 * fire a redirect). Keeping the name in ONE place means the proxy filter
 * can never drift from the auth instance that writes the cookie.
 *
 * This file must stay dependency-free (pure constants): src/proxy.ts runs
 * in the Next.js proxy runtime, which cannot bundle better-auth or Prisma.
 */

export const STAFF_COOKIE_PREFIX = 'cit-staff';
export const STAFF_SESSION_COOKIE = `${STAFF_COOKIE_PREFIX}.session_token`;

export const CUSTOMER_COOKIE_PREFIX = 'cit-customer';
export const CUSTOMER_SESSION_COOKIE = `${CUSTOMER_COOKIE_PREFIX}.session_token`;
