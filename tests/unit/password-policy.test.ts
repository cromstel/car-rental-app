import { describe, expect, it } from 'vitest';

import { COMMON_PASSWORDS, passwordSchema } from '@/types/common';

/**
 * Password policy tests — PRD §6.1 / IMPLEMENT.md §12.
 * Enforces minimum length, mixed characters, and a blocklist
 * of common passwords.
 */
describe('passwordSchema', () => {
  it('accepts a strong password with mixed characters', () => {
    const result = passwordSchema.safeParse('Abc1!2');
    expect(result.success).toBe(true);
  });

  it('rejects passwords shorter than 6 characters', () => {
    const result = passwordSchema.safeParse('Ab1!');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('6 characters');
    }
  });

  it('rejects passwords without a mix of letters and numbers', () => {
    const result = passwordSchema.safeParse('abcdef');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('mix'))).toBe(true);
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
