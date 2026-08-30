import { createHash, randomInt } from 'crypto';

/**
 * Phone verification OTP — PRD §6.1: "phone verification (SMS OTP), ...
 * required before an account is usable." Pure logic, no Prisma import,
 * same split as account-lockout.ts: the shell (send/verify API routes)
 * calls into this, this has no idea a database exists.
 *
 * A 6-digit code, hashed at rest (never plaintext, same defensive posture
 * as a password — a database leak should not hand out live OTPs), valid
 * for 10 minutes. The window is an engineering default, not a CIT
 * decision — a single constant, easy to revisit.
 */
export const PHONE_OTP_VALIDITY_MINUTES = 10;

export const generateOtpCode = (): string =>
  // randomInt is cryptographically strong (Node's crypto, not Math.random)
  // and inclusive-exclusive, so this covers 000000–999999 uniformly.
  String(randomInt(0, 1_000_000)).padStart(6, '0');

export const hashOtpCode = (code: string): string =>
  createHash('sha256').update(code).digest('hex');

export const otpExpiresAt = (from: Date = new Date()): Date =>
  new Date(from.getTime() + PHONE_OTP_VALIDITY_MINUTES * 60 * 1000);

export const isOtpExpired = (expiresAt: Date, now: Date = new Date()): boolean =>
  now.getTime() >= expiresAt.getTime();

/** Constant-time-ish comparison via hash equality — both sides are already
 * fixed-length hex digests, so a straight `===` doesn't leak timing
 * information proportional to a guessed plaintext the way comparing raw
 * codes character-by-character early-exit would. */
export const otpMatches = (candidateCode: string, storedHash: string): boolean =>
  hashOtpCode(candidateCode) === storedHash;
