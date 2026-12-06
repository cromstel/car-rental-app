/**
 * Module 4: Dynamic Surge Pricing & Promotional Discount Engine
 * Computes seasonal demand surge multipliers and validates promotional discount codes.
 */

export type PromoCode = {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  value: number; // e.g. 10 for 10% or 50 for GHS 50
  minBookingAmountGhs?: number;
  active: boolean;
};

// Built-in active promo codes
const MOCK_PROMO_CODES: Record<string, PromoCode> = {
  WELCOME10: { code: 'WELCOME10', discountType: 'PERCENTAGE', value: 10, active: true },
  CITSPECIAL: {
    code: 'CITSPECIAL',
    discountType: 'FIXED',
    value: 50,
    minBookingAmountGhs: 300,
    active: true,
  },
};

/**
 * Calculate peak season surge multiplier based on month/holiday.
 * E.g. December (Christmas period in Ghana) applies a 1.25x surge.
 */
export const getSeasonalSurgeMultiplier = (date: Date): number => {
  const month = date.getMonth(); // 0-indexed (11 = December)
  if (month === 11) {
    return 1.25; // Christmas peak surge in Ghana
  }
  if (month === 7 || month === 8) {
    return 1.15; // Summer / festival season surge
  }
  return 1.0;
};

/**
 * Validate and compute discount for a promo code.
 */
export const applyPromoCode = (
  code: string,
  baseAmountGhs: number,
): { valid: boolean; discountGhs: number; error?: string } => {
  const upperCode = code.toUpperCase().trim();
  const promo = MOCK_PROMO_CODES[upperCode];

  if (!promo || !promo.active) {
    return { valid: false, discountGhs: 0, error: 'Invalid or expired promotional code' };
  }

  if (promo.minBookingAmountGhs && baseAmountGhs < promo.minBookingAmountGhs) {
    return {
      valid: false,
      discountGhs: 0,
      error: `Minimum booking amount of GHS ${promo.minBookingAmountGhs} required for this code`,
    };
  }

  let discountGhs = 0;
  if (promo.discountType === 'PERCENTAGE') {
    discountGhs = (baseAmountGhs * promo.value) / 100;
  } else {
    discountGhs = promo.value;
  }

  return {
    valid: true,
    discountGhs: Number(Math.min(baseAmountGhs, discountGhs).toFixed(2)),
  };
};
