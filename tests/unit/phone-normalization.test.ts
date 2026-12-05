import { describe, expect, it } from 'vitest';

import { digitsOnly, toE164Ghana, toGhanaDigits } from '@/lib/notifications/providers/phone';

/**
 * Ghanaian number normalisation sits between the customer form and two SMS
 * transports that disagree about format (Africa's Talking wants `+233…`,
 * Arkesel wants bare `233…`). A number this module rejects is a notification
 * that is silently never sent, so the boundaries are pinned here rather than
 * left to inspection.
 */
describe('toE164Ghana', () => {
  it('accepts the E.164 form the customer registration form produces', () => {
    // `ghanaPhoneSchema` in src/types/common.ts accepts `\+233\d{9}` — nine
    // subscriber digits after the country code, twelve digits in total.
    expect(toE164Ghana('+233201234567')).toBe('+233201234567');
  });

  it('accepts the country code without a leading plus', () => {
    expect(toE164Ghana('233201234567')).toBe('+233201234567');
  });

  it('accepts the local ten-digit national format', () => {
    expect(toE164Ghana('0201234567')).toBe('+233201234567');
  });

  it('accepts nine subscriber digits with no trunk prefix at all', () => {
    expect(toE164Ghana('201234567')).toBe('+233201234567');
  });

  it('tolerates spaces, dashes and parentheses', () => {
    expect(toE164Ghana('+233 (0) 30 200 0000')).toBe('+233302000000');
  });

  it('rejects a non-Ghanaian number rather than billing it internationally', () => {
    expect(toE164Ghana('+12025550143')).toBeNull();
    expect(toE164Ghana('+254712345678')).toBeNull();
  });

  it('rejects a number with the wrong subscriber-digit count', () => {
    // 233 + ten digits is thirteen — one digit too many for Ghana.
    expect(toE164Ghana('2332012345678')).toBeNull();
    // 233 + eight digits is eleven — one digit too few.
    expect(toE164Ghana('23320123456')).toBeNull();
  });

  it('rejects an empty or digit-free value', () => {
    expect(toE164Ghana('')).toBeNull();
    expect(toE164Ghana('not-a-number')).toBeNull();
  });
});

describe('toGhanaDigits', () => {
  it('returns the bare country-coded form Arkesel expects, with no plus', () => {
    expect(toGhanaDigits('+233201234567')).toBe('233201234567');
    expect(toGhanaDigits('0201234567')).toBe('233201234567');
  });

  it('returns null for a number that cannot be normalised', () => {
    expect(toGhanaDigits('+12025550143')).toBeNull();
  });
});

describe('digitsOnly', () => {
  it('strips every non-digit character', () => {
    expect(digitsOnly('+233 (0) 30-200 0000')).toBe('233302000000');
  });
});
