import { afterEach, describe, expect, it, vi } from 'vitest';

import { isTestEnvironment } from '@/lib/test-env';

/**
 * The "is this a test run?" decision.
 *
 * Every place in the codebase that behaves differently under test asks
 * this question, so the question has to have exactly one answer and the
 * answer has to be written down. Getting it wrong in the permissive
 * direction is the dangerous direction: a production box that answered
 * "yes, this is a test" would silence its notification failures and
 * nobody would know a push provider had been down for a week.
 *
 * `vi.stubEnv` is used rather than assigning `process.env.NODE_ENV`
 * directly, because Next.js types `NODE_ENV` as a read-only literal
 * union (`'development' | 'production' | 'test'`) and values outside
 * that set are exactly what these tests need to try.
 */
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('isTestEnvironment', () => {
  it('recognises the environment Vitest actually runs in', () => {
    // Vitest sets NODE_ENV=test and VITEST=true; TEST=true as well.
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('VITEST', 'true');
    vi.stubEnv('TEST', 'true');
    expect(isTestEnvironment()).toBe(true);
  });

  it('treats a bare NODE_ENV=test as a test run', () => {
    // A runner that does not set VITEST — Jest, or a plain node script
    // that sets NODE_ENV by hand — must still be recognised.
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('VITEST', undefined);
    vi.stubEnv('TEST', undefined);
    expect(isTestEnvironment()).toBe(true);
  });

  it('recognises a test run from VITEST alone, when NODE_ENV was already set', () => {
    // Vitest only sets NODE_ENV if it is unset: `NODE_ENV=production
    // vitest run` leaves NODE_ENV=production but is still a test run.
    // The VITEST marker is what catches that case.
    vi.stubEnv('NODE_ENV', 'staging');
    vi.stubEnv('VITEST', 'true');
    vi.stubEnv('TEST', undefined);
    expect(isTestEnvironment()).toBe(true);
  });

  it('recognises a test run from TEST alone', () => {
    vi.stubEnv('NODE_ENV', undefined);
    vi.stubEnv('VITEST', undefined);
    vi.stubEnv('TEST', 'true');
    expect(isTestEnvironment()).toBe(true);
  });

  it('is not a test run in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VITEST', undefined);
    vi.stubEnv('TEST', undefined);
    expect(isTestEnvironment()).toBe(false);
  });

  it('is not a test run in development', () => {
    vi.stubEnv('NODE_ENV', 'development');
    vi.stubEnv('VITEST', undefined);
    vi.stubEnv('TEST', undefined);
    expect(isTestEnvironment()).toBe(false);
  });

  it('lets production win over a stray VITEST marker', () => {
    // The dangerous direction. A production box with a leftover VITEST
    // variable in its environment must still log its errors — silencing
    // notification failures in production is how a provider outage goes
    // unnoticed for a week.
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('VITEST', 'true');
    vi.stubEnv('TEST', 'true');
    expect(isTestEnvironment()).toBe(false);
  });

  it('is not a test run when nothing identifies one', () => {
    vi.stubEnv('NODE_ENV', undefined);
    vi.stubEnv('VITEST', undefined);
    vi.stubEnv('TEST', undefined);
    expect(isTestEnvironment()).toBe(false);
  });

  it('does not treat an unrelated NODE_ENV value as a test run', () => {
    vi.stubEnv('NODE_ENV', 'staging');
    vi.stubEnv('VITEST', undefined);
    vi.stubEnv('TEST', undefined);
    expect(isTestEnvironment()).toBe(false);
  });
});
