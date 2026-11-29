/**
 * Loyalty Rewards & Tier Management — PRD §6.11.
 * Pure business logic for earning points, tier calculation, and points redemption.
 */

export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD';

export const POINTS_PER_GHS = 10; // 10 points per GHS spent
export const REDEMPTION_RATE_GHS_PER_POINT = 0.05; // 1 point = 0.05 GHS discount (20 points = 1 GHS)

export const TIER_THRESHOLDS = {
  BRONZE: 0,
  SILVER: 1000,
  GOLD: 5000,
};

export const TIER_MULTIPLIERS = {
  BRONZE: 1.0,
  SILVER: 1.25, // 25% bonus points
  GOLD: 1.5,   // 50% bonus points
};

/**
 * Calculate points earned for a rental amount given the customer's loyalty tier.
 */
export const calculateEarnedPoints = (rentalAmountGhs: number, tier: LoyaltyTier = 'BRONZE'): number => {
  if (rentalAmountGhs <= 0) return 0;
  const multiplier = TIER_MULTIPLIERS[tier] ?? 1.0;
  return Math.round(rentalAmountGhs * POINTS_PER_GHS * multiplier);
};

/**
 * Determine loyalty tier based on accumulated lifetime or balance points.
 */
export const calculateTier = (totalPointsEarned: number): LoyaltyTier => {
  if (totalPointsEarned >= TIER_THRESHOLDS.GOLD) return 'GOLD';
  if (totalPointsEarned >= TIER_THRESHOLDS.SILVER) return 'SILVER';
  return 'BRONZE';
};

/**
 * Calculate discount in GHS for a given number of points to redeem.
 */
export const calculateRedemptionDiscountGhs = (pointsToRedeem: number): number => {
  if (pointsToRedeem <= 0) return 0;
  return Number((pointsToRedeem * REDEMPTION_RATE_GHS_PER_POINT).toFixed(2));
};

/**
 * Validate points redemption request against balance and maximum allowable discount percentage (e.g. max 50% of booking base).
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
  const maxDiscountGhs = baseBookingAmountGhs * 0.5; // Max 50% discount from loyalty points

  if (discountGhs > maxDiscountGhs) {
    const maxPoints = Math.floor(maxDiscountGhs / REDEMPTION_RATE_GHS_PER_POINT);
    return {
      valid: false,
      discountGhs: maxDiscountGhs,
      error: `Maximum redemption for this booking is ${maxPoints} points (50% of base amount)`,
    };
  }

  return { valid: true, discountGhs };
};
