import { describe, expect, it } from 'vitest';
import {
  MAX_REDEMPTION_SHARE,
  POINTS_PER_GHS,
  REDEMPTION_RATE_GHS_PER_POINT,
  TIER_MULTIPLIERS,
  TIER_THRESHOLDS,
  calculateRedemptionDiscountGhs,
  calculateTier,
  pointsForBooking,
  validatePointsRedemption,
} from '@/lib/loyalty';

/**
 * Loyalty rules (src/lib/loyalty) — the single source of truth for earn,
 * tier and redeem logic. The RATE and THRESHOLDS are placeholders pending
 * CIT sign-off, so these assert the *properties* that must hold whatever
 * the numbers turn out to be — never negative, never rounded up, nothing
 * earned on a zero-value booking — plus the current values themselves, so
 * changing them is a deliberate act that updates a test rather than a
 * silent change in what customers are owed.
 */
describe('pointsForBooking', () => {
  it('awards the documented rate (1 point per GHS 10)', () => {
    expect(POINTS_PER_GHS).toBe(0.1);
    expect(pointsForBooking(100)).toBe(10);
    expect(pointsForBooking(1000)).toBe(100);
  });

  it('floors partial points rather than rounding a fraction up into a free one', () => {
    expect(pointsForBooking(99)).toBe(9);
    expect(pointsForBooking(9)).toBe(0);
    expect(pointsForBooking(19.99)).toBe(1);
  });

  it('earns nothing on a zero-value booking', () => {
    expect(pointsForBooking(0)).toBe(0);
  });

  it('never returns negative points, even for a negative total', () => {
    // A negative total would mean a refund/adjustment — it must not silently
    // debit the customer's balance through the earn path.
    expect(pointsForBooking(-500)).toBe(0);
  });

  it('is defensive about non-finite input', () => {
    expect(pointsForBooking(Number.NaN)).toBe(0);
    expect(pointsForBooking(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('applies the tier multiplier when a tier is given', () => {
    // BRONZE pays the base rate.
    expect(pointsForBooking(1000, 'BRONZE')).toBe(100);
    // Higher tiers earn more per GHS — the multiplier is multiplicative.
    const silver = pointsForBooking(1000, 'SILVER');
    const gold = pointsForBooking(1000, 'GOLD');
    expect(silver).toBe(Math.floor(1000 * POINTS_PER_GHS * TIER_MULTIPLIERS.SILVER));
    expect(gold).toBe(Math.floor(1000 * POINTS_PER_GHS * TIER_MULTIPLIERS.GOLD));
    expect(gold).toBeGreaterThan(silver);
    expect(silver).toBeGreaterThan(pointsForBooking(1000, 'BRONZE'));
  });
});

describe('calculateTier', () => {
  it('defaults everything below SILVER to BRONZE', () => {
    expect(calculateTier(0)).toBe('BRONZE');
    expect(calculateTier(TIER_THRESHOLDS.SILVER - 1)).toBe('BRONZE');
  });

  it('returns SILVER at and above the SILVER threshold, below GOLD', () => {
    expect(calculateTier(TIER_THRESHOLDS.SILVER)).toBe('SILVER');
    expect(calculateTier(TIER_THRESHOLDS.GOLD - 1)).toBe('SILVER');
  });

  it('returns GOLD at and above the GOLD threshold', () => {
    expect(calculateTier(TIER_THRESHOLDS.GOLD)).toBe('GOLD');
    expect(calculateTier(TIER_THRESHOLDS.GOLD + 100000)).toBe('GOLD');
  });

  it('thresholds are strictly ordered BRONZE < SILVER < GOLD', () => {
    expect(TIER_THRESHOLDS.BRONZE).toBeLessThan(TIER_THRESHOLDS.SILVER);
    expect(TIER_THRESHOLDS.SILVER).toBeLessThan(TIER_THRESHOLDS.GOLD);
  });
});

describe('calculateRedemptionDiscountGhs', () => {
  it('converts points to GHS at the documented rate', () => {
    expect(REDEMPTION_RATE_GHS_PER_POINT).toBe(0.05);
    expect(calculateRedemptionDiscountGhs(1000)).toBe(50);
    expect(calculateRedemptionDiscountGhs(20)).toBe(1);
  });

  it('returns 0 for zero or negative input', () => {
    expect(calculateRedemptionDiscountGhs(0)).toBe(0);
    expect(calculateRedemptionDiscountGhs(-100)).toBe(0);
  });
});

describe('validatePointsRedemption', () => {
  it('rejects negative redemption', () => {
    const r = validatePointsRedemption(-1, 1000, 500);
    expect(r.valid).toBe(false);
    expect(r.error).toMatch(/negative/i);
  });

  it('rejects more points than the balance holds', () => {
    const r = validatePointsRedemption(1001, 1000, 500);
    expect(r.valid).toBe(false);
    expect(r.error).toMatch(/insufficient/i);
  });

  it('accepts a redemption within balance and the booking cap', () => {
    const r = validatePointsRedemption(100, 1000, 500);
    expect(r.valid).toBe(true);
    expect(r.discountGhs).toBe(5);
  });

  it('caps the discount at MAX_REDEMPTION_SHARE of the base amount', () => {
    expect(MAX_REDEMPTION_SHARE).toBe(0.5);
    // 10,000 points = GHS 500 discount, but 50% of a GHS 500 base is GHS 250.
    const r = validatePointsRedemption(10000, 10000, 500);
    expect(r.valid).toBe(false);
    expect(r.discountGhs).toBe(250);
    expect(r.error).toMatch(/maximum redemption/i);
  });
});
