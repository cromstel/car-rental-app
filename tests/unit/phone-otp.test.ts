import { describe, expect, it } from 'vitest';
import {
  generateOtpCode,
  hashOtpCode,
  isOtpExpired,
  otpExpiresAt,
  otpMatches,
  PHONE_OTP_VALIDITY_MINUTES,
} from '@/lib/auth/phone-otp';

describe('generateOtpCode', () => {
  it('always produces a 6-digit string', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateOtpCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it('pads codes below 100000 with leading zeros', () => {
    // Statistically near-certain to hit a small value across many draws;
    // the real guarantee this pins is the padStart behavior itself.
    const codes = Array.from({ length: 200 }, () => generateOtpCode());
    expect(codes.every((code) => code.length === 6)).toBe(true);
  });
});

describe('hashOtpCode / otpMatches', () => {
  it('the same code hashes to the same value', () => {
    expect(hashOtpCode('123456')).toBe(hashOtpCode('123456'));
  });

  it('different codes hash differently', () => {
    expect(hashOtpCode('123456')).not.toBe(hashOtpCode('654321'));
  });

  it('never stores the plaintext code in the hash', () => {
    expect(hashOtpCode('123456')).not.toContain('123456');
  });

  it('otpMatches confirms the correct code', () => {
    const hash = hashOtpCode('482913');
    expect(otpMatches('482913', hash)).toBe(true);
  });

  it('otpMatches rejects a wrong code', () => {
    const hash = hashOtpCode('482913');
    expect(otpMatches('000000', hash)).toBe(false);
  });
});

describe('otpExpiresAt / isOtpExpired', () => {
  it(`expires ${PHONE_OTP_VALIDITY_MINUTES} minutes from the given instant`, () => {
    const from = new Date('2026-09-01T12:00:00Z');
    const expiry = otpExpiresAt(from);
    expect(expiry.toISOString()).toBe('2026-09-01T12:10:00.000Z');
  });

  it('is not expired before the expiry instant', () => {
    const expiry = new Date('2026-09-01T12:10:00Z');
    expect(isOtpExpired(expiry, new Date('2026-09-01T12:09:59Z'))).toBe(false);
  });

  it('is expired exactly at the expiry instant', () => {
    const expiry = new Date('2026-09-01T12:10:00Z');
    expect(isOtpExpired(expiry, new Date('2026-09-01T12:10:00Z'))).toBe(true);
  });

  it('is expired after the expiry instant', () => {
    const expiry = new Date('2026-09-01T12:10:00Z');
    expect(isOtpExpired(expiry, new Date('2026-09-01T12:10:01Z'))).toBe(true);
  });
});
