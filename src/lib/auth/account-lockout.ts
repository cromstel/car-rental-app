/**
 * Shared login-attempt lockout logic — IMPLEMENT.md §12 / PRD §6.1: after 5
 * consecutive failed logins, lock the account for 15 minutes; reset the
 * counter on success. This is distinct from Better Auth's own twoFactor
 * account-lockout (which only covers repeated failed *second-factor*
 * verifications) — Better Auth has no built-in lockout for the initial
 * password step, so that piece is hand-rolled here and wired into both
 * lib/auth/customer.ts and lib/auth/staff.ts via a `before`/`after` hook on
 * the `/sign-in/email` path.
 *
 * Deliberately decoupled from Prisma's generated delegate types (the
 * caller passes small closures instead) so this file has no dependency on
 * exactly how `@prisma/client`'s WhereUniqueInput is shaped — that could
 * not be verified in the environment this was written in, see the note in
 * customer.ts / staff.ts and PROGRESS.md.
 *
 * NOTE FOR THE NEXT SESSION: `ctx.context.newSession` (used in
 * customer.ts/staff.ts to detect sign-in success) is this file's one
 * unverified assumption about Better Auth's hook context shape — confirm
 * it against a real sign-in attempt once the client is generated, and
 * adjust if the actual field differs.
 */

export const MAX_FAILED_LOGIN_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MINUTES = 15;

export class AccountLockedError extends Error {
  constructor(public readonly lockedUntil: Date) {
    super(`Too many failed login attempts. Try again after ${lockedUntil.toISOString()}.`);
    this.name = 'AccountLockedError';
  }
}

type AccountLockState = { id: string; failedLoginAttempts: number; lockedUntil: Date | null };

/** Call from a `before` hook on `/sign-in/email` — throws if the account is
 * currently locked out, otherwise no-op. */
export const assertNotLockedOut = async (
  findByEmail: (email: string) => Promise<AccountLockState | null>,
  email: string,
): Promise<void> => {
  const account = await findByEmail(email);
  if (account?.lockedUntil && account.lockedUntil > new Date()) {
    throw new AccountLockedError(account.lockedUntil);
  }
};

/** Call from an `after` hook on `/sign-in/email` — increments/resets the
 * counter depending on whether the attempt succeeded. */
export const recordLoginAttempt = async (
  findByEmail: (email: string) => Promise<AccountLockState | null>,
  updateAttempts: (
    id: string,
    data: { failedLoginAttempts: number; lockedUntil: Date | null },
  ) => Promise<unknown>,
  email: string,
  succeeded: boolean,
): Promise<void> => {
  const account = await findByEmail(email);
  if (!account) return;

  if (succeeded) {
    if (account.failedLoginAttempts !== 0 || account.lockedUntil !== null) {
      await updateAttempts(account.id, { failedLoginAttempts: 0, lockedUntil: null });
    }
    return;
  }

  const attempts = account.failedLoginAttempts + 1;
  const lockedUntil =
    attempts >= MAX_FAILED_LOGIN_ATTEMPTS
      ? new Date(Date.now() + LOCKOUT_DURATION_MINUTES * 60 * 1000)
      : null;

  await updateAttempts(account.id, { failedLoginAttempts: attempts, lockedUntil });
};
