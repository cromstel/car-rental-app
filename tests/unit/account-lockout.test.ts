import { describe, expect, it, vi } from 'vitest';
import {
  AccountLockedError,
  assertNotLockedOut,
  LOCKOUT_DURATION_MINUTES,
  MAX_FAILED_LOGIN_ATTEMPTS,
  recordLoginAttempt,
} from '@/lib/auth/account-lockout';

type State = { id: string; failedLoginAttempts: number; lockedUntil: Date | null };
type UpdateData = { failedLoginAttempts: number; lockedUntil: Date | null };

const makeFinder = (state: State | null) => vi.fn(async () => state);
const makeUpdate = () =>
  vi.fn<(id: string, data: UpdateData) => Promise<undefined>>(async () => undefined);

describe('assertNotLockedOut', () => {
  it('does nothing for an account with no lock', async () => {
    const find = makeFinder({ id: '1', failedLoginAttempts: 0, lockedUntil: null });
    await expect(assertNotLockedOut(find, 'a@example.com')).resolves.toBeUndefined();
  });

  it('does nothing for an unknown email — the auth flow itself decides invalid-credentials', async () => {
    const find = makeFinder(null);
    await expect(assertNotLockedOut(find, 'nobody@example.com')).resolves.toBeUndefined();
  });

  it('throws AccountLockedError while lockedUntil is in the future', async () => {
    const lockedUntil = new Date(Date.now() + 60_000);
    const find = makeFinder({ id: '1', failedLoginAttempts: 5, lockedUntil });
    await expect(assertNotLockedOut(find, 'a@example.com')).rejects.toBeInstanceOf(
      AccountLockedError,
    );
  });

  it('does not throw once lockedUntil has passed — a stale lock does not itself unlock the account, but this check does not re-block it either', async () => {
    const lockedUntil = new Date(Date.now() - 1000);
    const find = makeFinder({ id: '1', failedLoginAttempts: 5, lockedUntil });
    await expect(assertNotLockedOut(find, 'a@example.com')).resolves.toBeUndefined();
  });
});

describe('recordLoginAttempt', () => {
  it('a successful login resets a nonzero counter', async () => {
    const find = makeFinder({ id: '1', failedLoginAttempts: 3, lockedUntil: null });
    const update = makeUpdate();
    await recordLoginAttempt(find, update, 'a@example.com', true);
    expect(update).toHaveBeenCalledWith('1', { failedLoginAttempts: 0, lockedUntil: null });
  });

  it('a successful login is a no-op write when the counter is already zero', async () => {
    const find = makeFinder({ id: '1', failedLoginAttempts: 0, lockedUntil: null });
    const update = makeUpdate();
    await recordLoginAttempt(find, update, 'a@example.com', true);
    expect(update).not.toHaveBeenCalled();
  });

  it('a failed login increments the counter without locking, below the threshold', async () => {
    const find = makeFinder({ id: '1', failedLoginAttempts: 2, lockedUntil: null });
    const update = makeUpdate();
    await recordLoginAttempt(find, update, 'a@example.com', false);
    expect(update).toHaveBeenCalledWith('1', { failedLoginAttempts: 3, lockedUntil: null });
  });

  it(`locks the account for ${LOCKOUT_DURATION_MINUTES} minutes on the ${MAX_FAILED_LOGIN_ATTEMPTS}th failure`, async () => {
    const find = makeFinder({
      id: '1',
      failedLoginAttempts: MAX_FAILED_LOGIN_ATTEMPTS - 1,
      lockedUntil: null,
    });
    const update = makeUpdate();
    const before = Date.now();
    await recordLoginAttempt(find, update, 'a@example.com', false);
    const [, data] = update.mock.calls[0];
    expect(data.failedLoginAttempts).toBe(MAX_FAILED_LOGIN_ATTEMPTS);
    expect(data.lockedUntil).not.toBeNull();
    const lockedForMs = (data.lockedUntil as Date).getTime() - before;
    expect(lockedForMs).toBeGreaterThan((LOCKOUT_DURATION_MINUTES - 1) * 60 * 1000);
    expect(lockedForMs).toBeLessThanOrEqual(LOCKOUT_DURATION_MINUTES * 60 * 1000 + 1000);
  });

  it('a failure past the threshold keeps the account locked (does not un-lock)', async () => {
    const find = makeFinder({
      id: '1',
      failedLoginAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      lockedUntil: new Date(Date.now() + 60_000),
    });
    const update = makeUpdate();
    await recordLoginAttempt(find, update, 'a@example.com', false);
    const [, data] = update.mock.calls[0];
    expect(data.lockedUntil).not.toBeNull();
  });

  it('is a no-op for an unknown email, never throws', async () => {
    const find = makeFinder(null);
    const update = makeUpdate();
    await expect(
      recordLoginAttempt(find, update, 'nobody@example.com', false),
    ).resolves.toBeUndefined();
    expect(update).not.toHaveBeenCalled();
  });
});
