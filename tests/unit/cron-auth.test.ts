import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  authorizeCronRequest,
  CRON_SWEEP_ROUTES,
  isCronSecretConfigured,
  isCronSweepRoute,
  readBearerToken,
  verifyCronSecret,
} from '@/lib/auth/cron-auth';

/**
 * The cron credential — machine-to-machine auth for the scheduled sweeps.
 *
 * Every input here is attacker-controlled: the sweep endpoints are
 * reachable over the internet by anyone who knows the URL, and the
 * credential is a bearer token, so the tests are about what the server
 * does with a WRONG one.
 *
 * The three behaviours that matter:
 *
 *  - a correct secret is accepted, a wrong or missing one is not;
 *  - a wrong-LENGTH secret is rejected CLEANLY. `crypto.timingSafeEqual`
 *    throws a RangeError on a length mismatch, so comparing straight
 *    against an attacker-supplied token turned every short forgery into
 *    an unhandled 500 instead of a rejection — the same bug class the
 *    Paystack webhook had;
 *  - the secret authorises ONLY the allowlisted sweep routes. A leaked
 *    secret must not become a general API key.
 */

const SECRET = 'test-cron-secret-value';
const SWEEP_ROUTE = '/api/bookings/no-shows';

let originalSecret: string | undefined;

/** A minimal Headers-like reader, so the helper can be exercised without a
 * real Request object. */
const headersWith = (value: string | null) => ({
  get: (name: string) => (name.toLowerCase() === 'authorization' ? value : null),
});

beforeEach(() => {
  originalSecret = process.env.CRON_SECRET;
  process.env.CRON_SECRET = SECRET;
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
});

describe('verifyCronSecret', () => {
  it('accepts the correct secret', () => {
    expect(verifyCronSecret(SECRET)).toBe(true);
  });

  it('rejects a wrong secret', () => {
    expect(verifyCronSecret('not-the-secret')).toBe(false);
  });

  it('rejects a missing token', () => {
    expect(verifyCronSecret(null)).toBe(false);
    expect(verifyCronSecret('')).toBe(false);
  });

  // The regression this file exists for. `crypto.timingSafeEqual` throws a
  // RangeError when the two buffers differ in length, so comparing
  // straight against an attacker-supplied token turned every wrong-length
  // forgery into an unhandled 500 instead of a clean rejection.
  it('REJECTS a wrong-length secret instead of throwing', () => {
    expect(() => verifyCronSecret('short')).not.toThrow();
    expect(verifyCronSecret('short')).toBe(false);
  });

  it('rejects an over-long secret without throwing', () => {
    expect(() => verifyCronSecret(`${SECRET}-and-then-some`)).not.toThrow();
    expect(verifyCronSecret(`${SECRET}-and-then-some`)).toBe(false);
  });

  it('rejects junk of arbitrary length without throwing', () => {
    ['x', '??', 'a'.repeat(1000), '\u0000', '💥'].forEach((junk) => {
      expect(() => verifyCronSecret(junk)).not.toThrow();
      expect(verifyCronSecret(junk)).toBe(false);
    });
  });

  it('rejects everything when the secret is not configured', () => {
    delete process.env.CRON_SECRET;
    expect(isCronSecretConfigured()).toBe(false);
    expect(() => verifyCronSecret(SECRET)).not.toThrow();
    expect(verifyCronSecret(SECRET)).toBe(false);
  });
});

describe('readBearerToken', () => {
  it('reads the token out of a Bearer header', () => {
    expect(readBearerToken(`Bearer ${SECRET}`)).toBe(SECRET);
  });

  it('is case-insensitive about the scheme', () => {
    expect(readBearerToken(`bearer ${SECRET}`)).toBe(SECRET);
  });

  it('rejects a different scheme', () => {
    expect(readBearerToken(`Basic ${SECRET}`)).toBeNull();
    expect(readBearerToken(SECRET)).toBeNull();
  });

  it('rejects an empty or missing header', () => {
    expect(readBearerToken(null)).toBeNull();
    expect(readBearerToken('')).toBeNull();
    expect(readBearerToken('Bearer ')).toBeNull();
    expect(readBearerToken('Bearer')).toBeNull();
  });
});

describe('isCronSweepRoute', () => {
  it('permits every allowlisted sweep route', () => {
    CRON_SWEEP_ROUTES.forEach((route) => {
      expect(isCronSweepRoute(route)).toBe(true);
    });
  });

  it('refuses any route that is not an allowlisted sweep', () => {
    [
      '/api/corporate-accounts',
      '/api/corporate-accounts/cp_123/approve',
      '/api/invoices/inv_123',
      '/api/payments/paystack/webhook',
      '/api/auth/sign-in/email',
      '/admin',
      '/',
    ].forEach((route) => {
      expect(isCronSweepRoute(route)).toBe(false);
    });
  });

  it('does not treat a prefix of a sweep route as the sweep route', () => {
    expect(isCronSweepRoute('/api/bookings/no-shows-extra')).toBe(false);
    expect(isCronSweepRoute('/api/invoices/reminders/anything')).toBe(false);
  });
});

describe('authorizeCronRequest', () => {
  it('authorises a correct bearer token on an allowlisted sweep', () => {
    expect(authorizeCronRequest(headersWith(`Bearer ${SECRET}`), SWEEP_ROUTE)).toEqual({
      authorized: true,
      via: 'cron',
    });
  });

  it('rejects a wrong secret', () => {
    expect(authorizeCronRequest(headersWith('Bearer wrong-secret'), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'invalid',
    });
  });

  it('rejects a wrong-LENGTH secret without throwing', () => {
    expect(() => authorizeCronRequest(headersWith('Bearer x'), SWEEP_ROUTE)).not.toThrow();
    expect(authorizeCronRequest(headersWith('Bearer x'), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'invalid',
    });
  });

  // No credential at all is NOT a rejection — it means "this is a human
  // request", and the route falls through to the staff session check.
  it('reports "none" when no credential is presented, so the human path still runs', () => {
    expect(authorizeCronRequest(headersWith(null), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'none',
    });
    expect(authorizeCronRequest(headersWith(''), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'none',
    });
  });

  it('refuses a valid secret on a route that is not an allowlisted sweep', () => {
    expect(authorizeCronRequest(headersWith(`Bearer ${SECRET}`), '/api/invoices/inv_1')).toEqual({
      authorized: false,
      via: 'invalid',
    });
    expect(
      authorizeCronRequest(headersWith(`Bearer ${SECRET}`), '/api/corporate-accounts'),
    ).toEqual({
      authorized: false,
      via: 'invalid',
    });
  });

  it('reports "misconfigured" when a credential is presented but CRON_SECRET is unset', () => {
    delete process.env.CRON_SECRET;
    expect(authorizeCronRequest(headersWith(`Bearer ${SECRET}`), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'misconfigured',
    });
  });

  it('reports "none" (not "misconfigured") when nothing is presented and the secret is unset', () => {
    delete process.env.CRON_SECRET;
    expect(authorizeCronRequest(headersWith(null), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'none',
    });
  });

  it('refuses a non-Bearer scheme even on an allowlisted sweep', () => {
    expect(authorizeCronRequest(headersWith(`Basic ${SECRET}`), SWEEP_ROUTE)).toEqual({
      authorized: false,
      via: 'invalid',
    });
  });
});
