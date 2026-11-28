import { describe, expect, it } from 'vitest';

import { COMMON_PASSWORDS, passwordSchema } from '@/types/common';

/**
 * Password policy tests — PRD §6.1 / IMPLEMENT.md §12.
 * Enforces minimum length, a mix of character classes, and a blocklist
 * of common passwords. The client-side schema is a first pass; Better
 * Auth's own minPasswordLength (lib/auth/customer.ts, lib/auth/staff.ts)
 * enforces the 12-character floor server-side regardless.
 */
describe('passwordSchema', () => {
  it('accepts a strong password with all character classes', () => {
    const result = passwordSchema.safeParse('CorrectHorse-Battery42!');
    expect(result.success).toBe(true);
  });

  it('rejects passwords shorter than 12 characters', () => {
    const result = passwordSchema.safeParse('Abc1!def');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('12 characters');
    }
  });

  it('rejects passwords without an uppercase letter', () => {
    const result = passwordSchema.safeParse('alllowercase123!');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('uppercase'))).toBe(true);
    }
  });

  it('rejects passwords without a lowercase letter', () => {
    const result = passwordSchema.safeParse('ALLUPPERCASE123!');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('lowercase'))).toBe(true);
    }
  });

  it('rejects passwords without a number', () => {
    const result = passwordSchema.safeParse('NoNumbersHere!');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('number'))).toBe(true);
    }
  });

  it('rejects passwords without a special character', () => {
    const result = passwordSchema.safeParse('NoSpecialChars42');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('special character'))).toBe(true);
    }
  });

  it('rejects every password in the common-password blocklist', () => {
    for (const common of COMMON_PASSWORDS) {
      const result = passwordSchema.safeParse(common);
      expect(result.success).toBe(false);
    }
  });

  it('rejects the blocklist entries even when padded to length 12', () => {
    // 'password123' is 11 chars — padding it to 12 with a digit would
    // still be a guessable pattern, so the blocklist must fire on the
    // normalized value, not the raw input.
    const result = passwordSchema.safeParse('password1234');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('too common'))).toBe(true);
    }
  });
});
