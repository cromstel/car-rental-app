import crypto from 'node:crypto';

/**
 * Machine-to-machine authentication for the scheduled sweeps.
 *
 * **Why this exists.** The four domain sweeps (booking reminders, invoice
 * reminders, no-show detection, licence expiry) and the quarterly corporate
 * review are idempotent endpoints that need something to CALL them. Until
 * now there was no scheduler in this stack, so they could only be driven by
 * a human pressing a button in the admin UI — which requires a Better Auth
 * STAFF session, something a cron cannot have. A cron has no browser, no
 * cookie jar and no way to complete an MFA challenge.
 *
 * So the cron needs its own credential: a shared secret, presented as a
 * bearer token, checked server-side. It is an ADDITIONAL path, never a
 * replacement — a staff member pressing the button still works exactly as
 * before (see `lib/auth/sweep-auth.ts`, which tries the cron path first and
 * falls back to the human session).
 *
 * **The secret is scoped to a fixed allowlist of routes.** A leaked
 * `CRON_SECRET` must not be a general-purpose API key: it may only drive
 * the sweeps below, never an arbitrary route. The allowlist lives here, in
 * one place, so a new sweep is added to the list deliberately rather than
 * becoming reachable by accident.
 *
 * **Comparison is constant-time.** `crypto.timingSafeEqual` throws a
 * RangeError when the two buffers differ in length, so the length is
 * checked first and the comparison itself is constant-time. Same discipline
 * as the Paystack webhook signature (lib/paystack/index.ts) and the GPS
 * push webhooks (lib/gps/webhook-verification.ts).
 *
 * **The secret is never logged, never placed in a URL and never returned
 * in a response.** It travels in the `Authorization` header only.
 */

/** The header the cron credential travels in. */
export const CRON_SECRET_HEADER = 'authorization';

/** The only scheme accepted — a bearer token, not a signed request. */
export const CRON_SECRET_SCHEME = 'Bearer';

/**
 * The routes a cron secret may drive.
 *
 * A fixed allowlist, deliberately: the credential authorises "run the
 * sweeps", nothing more. Adding a route here is a deliberate act, and a
 * request to any other route is refused even when the secret is correct.
 */
export const CRON_SWEEP_ROUTES = [
  '/api/bookings/reminders',
  '/api/bookings/no-shows',
  '/api/invoices/reminders',
  '/api/verifications/expiry-sweep',
  '/api/corporate-accounts/review',
  '/api/admin/backups',
] as const;

export type CronSweepRoute = (typeof CRON_SWEEP_ROUTES)[number];

/** Is this route one of the sweeps a cron may drive? */
export const isCronSweepRoute = (routePath: string): boolean =>
  (CRON_SWEEP_ROUTES as readonly string[]).includes(routePath);

/**
 * Is the cron credential configured at all?
 *
 * Kept separate from the comparison so the caller can tell "not
 * configured" (a deployment fault) apart from "wrong secret" (a forgery).
 */
export const isCronSecretConfigured = (): boolean => {
  const secret = process.env.CRON_SECRET;
  return typeof secret === 'string' && secret.trim().length > 0;
};

/**
 * Pull the bearer token out of an `Authorization` header value.
 *
 * Returns null when the header is absent, empty, or carries a different
 * scheme — a `Basic` credential is not a cron credential and must not be
 * silently treated as one.
 */
export const readBearerToken = (headerValue: string | null): string | null => {
  if (!headerValue) return null;
  const [scheme, ...rest] = headerValue.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== CRON_SECRET_SCHEME.toLowerCase()) return null;
  const token = rest.join(' ').trim();
  return token.length > 0 ? token : null;
};

/**
 * Compare a presented token against `CRON_SECRET`.
 *
 * The length check before `timingSafeEqual` is not defensive padding:
 * `timingSafeEqual` THROWS a RangeError when the two buffers differ in
 * length, so comparing straight against an attacker-supplied token meant
 * any wrong-length credential raised an unhandled exception instead of
 * being rejected — turning a rejected forgery into a 500 and making
 * "invalid credential" indistinguishable from "the scheduler is broken" in
 * the logs. Length is not a secret, so comparing it up front leaks nothing
 * while keeping the actual comparison constant-time.
 *
 * Never throws and never logs: an unset secret simply means no token can
 * be accepted.
 */
export const verifyCronSecret = (providedToken: string | null): boolean => {
  if (!providedToken) return false;
  if (!isCronSecretConfigured()) return false;

  const expectedBuffer = Buffer.from(process.env.CRON_SECRET as string, 'utf8');
  const providedBuffer = Buffer.from(providedToken, 'utf8');
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
};

/**
 * The outcome of checking a request against the cron credential.
 *
 * `none` means "no credential was presented at all" — the caller should
 * fall through to the human/staff path rather than answer 401, because a
 * staff member pressing the button in the admin UI sends no
 * `Authorization` header and must keep working.
 */
export type CronAuthResult =
  | { authorized: true; via: 'cron' }
  | { authorized: false; via: 'none' }
  | { authorized: false; via: 'invalid' }
  | { authorized: false; via: 'misconfigured' };

/**
 * Authorise a request as a cron call.
 *
 * `routePath` is the API path being called (e.g. `/api/bookings/reminders`)
 * and is checked against the allowlist BEFORE the secret is compared.
 */
export const authorizeCronRequest = (
  headers: { get(name: string): string | null },
  routePath: string,
): CronAuthResult => {
  const headerValue = headers.get(CRON_SECRET_HEADER);

  // No credential presented — not a cron call. The caller falls back to
  // the staff session path.
  if (!headerValue || headerValue.trim() === '') return { authorized: false, via: 'none' };

  // A credential WAS presented for a route that is not an allowlisted
  // sweep: refuse regardless of how good the credential is.
  if (!isCronSweepRoute(routePath)) return { authorized: false, via: 'invalid' };

  // A credential was presented for a real sweep but the secret is not
  // configured — a deployment fault, reported separately so it can be
  // surfaced as a 500 rather than looking like a forgery.
  if (!isCronSecretConfigured()) return { authorized: false, via: 'misconfigured' };

  const token = readBearerToken(headerValue);
  if (!token) return { authorized: false, via: 'invalid' };

  return verifyCronSecret(token)
    ? { authorized: true, via: 'cron' }
    : { authorized: false, via: 'invalid' };
};
