import { describe, expect, it } from 'vitest';

import { COMMON_PASSWORDS, passwordSchema } from '@/types/common';

/**
 * Password policy tests — PRD §6.1 / IMPLEMENT.md §12.
 * Enforces minimum length and a blocklist of common passwords.
 */
describe('passwordSchema', () => {
  it('accepts a strong password', () => {
    const result = passwordSchema.safeParse('Secret42');
    expect(result.success).toBe(true);
  });

  it('rejects passwords shorter than 6 characters', () => {
    const result = passwordSchema.safeParse('abc1');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toContain('6 characters');
    }
  });

  it('rejects every password in the common-password blocklist', () => {
    for (const common of COMMON_PASSWORDS) {
      const result = passwordSchema.safeParse(common);
      expect(result.success).toBe(false);
    }
  });

  it('rejects the blocklist entries even when padded', () => {
    const result = passwordSchema.safeParse('password1234');
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some((i) => i.message.includes('too common'))).toBe(true);
    }
  });
});
