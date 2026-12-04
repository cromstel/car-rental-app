/**
 * Loyalty points & tiers — PRD §6.11 / TODO-CHECKLIST.md §10.
 *
 * This module is the SINGLE source of truth for all loyalty business
 * logic. It is pure and Prisma-free (same discipline as lib/pricing
 * and lib/booking) so the earn/tier/redeem rules can be unit-tested
 * and shared with the mobile app. Do not add a second loyalty module —
 * an earlier `src/lib/booking/loyalty.ts` duplicated these rules with
 * different constants and was removed.
 *
 * ⚠️ THE EARN RATE AND TIER THRESHOLDS ARE PLACEHOLDERS AWAITING CIT
 * SIGN-OFF. The PRD names a points-based BRONZE/SILVER/GOLD scheme but
 * sets no rate or thresholds anywhere, so this uses deliberately
 * conservative starting values — the same "starting values, review
 * before launch" treatment the seeded fee rules get:
 *  - earn rate: 1 point per GHS 10 (POINTS_PER_GHS = 0.1)
 *  - tiers:    SILVER at 5,000 points, GOLD at 20,000 points
 *    (the thresholds already surfaced to customers in the loyalty UI,
 *     centralised here so there is exactly one definition)
 * Change these constants once CIT confirms the real numbers; nothing
 * else needs to move.
 */

export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD';

/** Points awarded per GHS 1 spent. Placeholder — see the note above. */
export const POINTS_PER_GHS = 0.1;

/** Points needed to reach each tier. Placeholder — see the note above. */
export const TIER_THRESHOLDS: Record<LoyaltyTier, number> = {
  BRONZE: 0,
  SILVER: 5000,
  GOLD: 20000,
};

/** Bonus multiplier applied when earning, by current tier. */
export const TIER_MULTIPLIERS: Record<LoyaltyTier, number> = {
  BRONZE: 1.0,
  SILVER: 1.05,
  GOLD: 1.1,
};

/** GHS discount granted per point redeemed (1 point = 0.05 GHS). */
export const REDEMPTION_RATE_GHS_PER_POINT = 0.05;

/** Max share of a booking's base amount payable with points. */
export const MAX_REDEMPTION_SHARE = 0.5;

/**
 * Points earned by completing a booking of `totalGhs` at the given
 * tier. Floors, so a partial point is never rounded up into a free one,
 * and never returns a negative — a refunded/zero booking earns nothing
 * rather than silently debiting the customer's balance.
 */
export const pointsForBooking = (totalGhs: number, tier: LoyaltyTier = 'BRONZE'): number => {
  if (!Number.isFinite(totalGhs) || totalGhs <= 0) return 0;
  const multiplier = TIER_MULTIPLIERS[tier] ?? 1.0;
  return Math.floor(totalGhs * POINTS_PER_GHS * multiplier);
};

/**
 * The tier a points balance qualifies for. Highest matching threshold
 * wins; below SILVER everything is BRONZE.
 */
export const calculateTier = (pointsBalance: number): LoyaltyTier => {
  if (pointsBalance >= TIER_THRESHOLDS.GOLD) return 'GOLD';
  if (pointsBalance >= TIER_THRESHOLDS.SILVER) return 'SILVER';
  return 'BRONZE';
};

/**
 * Discount in GHS for redeeming `pointsToRedeem` points.
 */
export const calculateRedemptionDiscountGhs = (pointsToRedeem: number): number => {
  if (pointsToRedeem <= 0) return 0;
  return Number((pointsToRedeem * REDEMPTION_RATE_GHS_PER_POINT).toFixed(2));
};

/**
 * Validate a redemption request against the customer's balance and the
 * cap on how much of a booking may be paid with points.
 */
export const validatePointsRedemption = (
  pointsToRedeem: number,
  currentBalance: number,
  baseBookingAmountGhs: number,
): { valid: boolean; discountGhs: number; error?: string } => {
  if (pointsToRedeem < 0) {
    return { valid: false, discountGhs: 0, error: 'Points to redeem cannot be negative' };
  }
  if (pointsToRedeem > currentBalance) {
    return { valid: false, discountGhs: 0, error: 'Insufficient loyalty points balance' };
  }
  const discountGhs = calculateRedemptionDiscountGhs(pointsToRedeem);
  const maxDiscountGhs = baseBookingAmountGhs * MAX_REDEMPTION_SHARE;
  if (discountGhs > maxDiscountGhs) {
    const maxPoints = Math.floor(maxDiscountGhs / REDEMPTION_RATE_GHS_PER_POINT);
    return {
      valid: false,
      discountGhs: maxDiscountGhs,
      error: `Maximum redemption for this booking is ${maxPoints} points (${MAX_REDEMPTION_SHARE * 100}% of base amount)`,
    };
  }
  return { valid: true, discountGhs };
};
