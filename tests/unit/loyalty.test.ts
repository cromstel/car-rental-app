import { describe, it, expect } from 'vitest';
import {
  calculateEarnedPoints,
  calculateTier,
  calculateRedemptionDiscountGhs,
  validatePointsRedemption,
} from '@/lib/booking/loyalty';

describe('Loyalty & Rewards Logic', () => {
  it('should calculate earned points correctly with tier multipliers', () => {
    expect(calculateEarnedPoints(100, 'BRONZE')).toBe(1000);
    expect(calculateEarnedPoints(100, 'SILVER')).toBe(1250);
    expect(calculateEarnedPoints(100, 'GOLD')).toBe(1500);
    expect(calculateEarnedPoints(0, 'BRONZE')).toBe(0);
    expect(calculateEarnedPoints(-50, 'BRONZE')).toBe(0);
  });

  it('should calculate customer tier correctly', () => {
    expect(calculateTier(500)).toBe('BRONZE');
    expect(calculateTier(1000)).toBe('SILVER');
    expect(calculateTier(3500)).toBe('SILVER');
    expect(calculateTier(5000)).toBe('GOLD');
    expect(calculateTier(10000)).toBe('GOLD');
  });

  it('should calculate redemption discount in GHS correctly', () => {
    expect(calculateRedemptionDiscountGhs(100)).toBe(5.00);
    expect(calculateRedemptionDiscountGhs(1000)).toBe(50.00);
    expect(calculateRedemptionDiscountGhs(0)).toBe(0);
  });

  it('should validate points redemption correctly', () => {
    // Valid redemption within 50% max discount
    const res1 = validatePointsRedemption(200, 1000, 100); // 200 pts = 10 GHS discount on 100 GHS booking
    expect(res1.valid).toBe(true);
    expect(res1.discountGhs).toBe(10);

    // Insufficient balance
    const res2 = validatePointsRedemption(1200, 1000, 100);
    expect(res2.valid).toBe(false);
    expect(res2.error).toContain('Insufficient loyalty points balance');

    // Exceeds 50% booking cap
    const res3 = validatePointsRedemption(2000, 3000, 100); // 2000 pts = 100 GHS discount on 100 GHS booking (max 50 GHS)
    expect(res3.valid).toBe(false);
    expect(res3.error).toContain('Maximum redemption');
  });
});
