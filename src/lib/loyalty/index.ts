export type LoyaltyTier = 'BRONZE' | 'SILVER' | 'GOLD';

export const POINTS_PER_GHS = 0.1;

export const pointsForBooking = (totalGhs: number): number => {
  if (!Number.isFinite(totalGhs) || totalGhs <= 0) return 0;
  return Math.floor(totalGhs * POINTS_PER_GHS);
};

export const redemptionValue = (points: number): number => points * 0.1;
export const pointsForRedemption = (discountGhs: number): number => Math.ceil(discountGhs / 0.1);
export const calculateTier = (points: number): LoyaltyTier => {
  if (points >= 5000) return 'GOLD';
  if (points >= 2000) return 'SILVER';
  return 'BRONZE';
};
