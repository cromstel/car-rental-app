import { describe, it, expect } from 'vitest';
import { getSeasonalSurgeMultiplier, applyPromoCode } from '@/lib/pricing/surge-promo';

describe('Dynamic Surge Pricing & Promotional Discount Engine', () => {
  it('should return seasonal surge multiplier for December', () => {
    const decDate = new Date('2026-12-20T10:00:00Z');
    expect(getSeasonalSurgeMultiplier(decDate)).toBe(1.25);

    const normalDate = new Date('2026-03-15T10:00:00Z');
    expect(getSeasonalSurgeMultiplier(normalDate)).toBe(1.0);
  });

  it('should validate and calculate percentage promo code discount', () => {
    const res = applyPromoCode('WELCOME10', 1000);
    expect(res.valid).toBe(true);
    expect(res.discountGhs).toBe(100);
  });

  it('should reject invalid promo codes or unmet minimums', () => {
    const invalid = applyPromoCode('BOGUS', 1000);
    expect(invalid.valid).toBe(false);

    const minNotMet = applyPromoCode('CITSPECIAL', 200); // requires min 300
    expect(minNotMet.valid).toBe(false);
    expect(minNotMet.error).toContain('Minimum booking amount');
  });
});
