import type { DiscountTier } from '@/lib/pricing';

/**
 * Pure helpers for the multi-day discount tiers that live on VehicleType
 * (PRD §4/§6.4 "7+ days" discounts; TODO-CHECKLIST.md §4). Kept free of any
 * Prisma import so the admin CRUD validation and the price calculator's
 * tier resolution are unit-testable in one place — see
 * tests/unit/discount-tiers.test.ts.
 *
 * Invariants the admin API enforces and the tests pin:
 *
 *   1. A tier's `minDays` is unique within a vehicle type. `resolveDiscountPct`
 *      picks the highest qualifying `minDays`, so two tiers at the same
 *      threshold would be ambiguous — which one applies would depend on row
 *      order, and a silent row-order-dependent discount is a billing bug.
 *   2. `discountPct` is in (0, 100]. A 100% discount is a free rental, which
 *      the business may legitimately choose; anything above 100% would make
 *      the charge negative (a refund the booking flow never asked for), so it
 *      is rejected. 0% is rejected too: a "0% off" tier is indistinguishable
 *      from no tier at all and only clutters the admin screen.
 */

export const MIN_DISCOUNT_PCT = 0;
export const MAX_DISCOUNT_PCT = 100;

/** The minimum shape these helpers need — a `minDays`, and optionally an id. */
export type TierLike = { minDays: number; id?: string };

/**
 * Sort tiers by ascending `minDays` for display — the admin screen lists
 * "3+ days → 5%, 7+ days → 10%" in reading order, not insertion order.
 */
export const sortTiersByMinDays = <T extends TierLike>(tiers: readonly T[]): T[] =>
  [...tiers].sort((a, b) => a.minDays - b.minDays);

/**
 * Duplicate-`minDays` check within one vehicle type. Returns the offending
 * `minDays` when a duplicate exists, `null` otherwise — the API turns a
 * non-null result into a 409 naming the clash. When editing an existing
 * tier, `ignoreTierId` excludes that tier's own current row from the check.
 */
export const findDuplicateMinDays = (
  tiers: readonly TierLike[],
  candidateMinDays: number,
  ignoreTierId?: string,
): number | null => {
  const clash = tiers.some((tier) => {
    if (tier.minDays !== candidateMinDays) return false;
    // When editing an existing tier, its own current row is not a duplicate.
    if (ignoreTierId && tier.id === ignoreTierId) return false;
    return true;
  });
  return clash ? candidateMinDays : null;
};

/**
 * Validate a single tier's fields the way the API does before writing —
 * returns a human-readable problem or `null` when the values are sound.
 * `minDays` must be a positive integer; `discountPct` in (0, 100].
 */
export const validateTierFields = (minDays: number, discountPct: number): string | null => {
  if (!Number.isInteger(minDays) || minDays <= 0) {
    return 'Minimum days must be a positive whole number of days';
  }
  if (Number.isNaN(discountPct) || discountPct <= MIN_DISCOUNT_PCT) {
    return 'Discount must be greater than 0%';
  }
  if (!Number.isFinite(discountPct) || discountPct > MAX_DISCOUNT_PCT) {
    return 'Discount cannot exceed 100% — that would make the rental charge negative';
  }
  return null;
};

/**
 * Raised when a tier's `minDays` is already taken within its vehicle type.
 * Thrown from inside the write transaction and carried out to the client as
 * a 409 — the ambiguity it prevents is a billing bug, so it must never fall
 * back to "whichever row the database happened to return first".
 */
export class DuplicateTierError extends Error {
  readonly vehicleTypeName: string;

  readonly minDays: number;

  constructor(vehicleTypeName: string, minDays: number) {
    super(`"${vehicleTypeName}" already has a tier for ${minDays}+ days`);
    this.name = 'DuplicateTierError';
    this.vehicleTypeName = vehicleTypeName;
    this.minDays = minDays;
  }
}

/** Re-exported so callers don't need two imports for one concept. */
export type { DiscountTier };
