/**
 * Pure fuel logic for the pickup/return inspection flow — PRD §6.10.
 *
 * Deliberately separate from execute-inspection.ts (the Prisma shell),
 * same split as inspection.ts/execute-inspection.ts: this half is
 * unit-tested with no database, that half is proven against a real
 * database in verify-handover.ts.
 *
 * The problem this solves: fuel used to be recorded as a free-text tier
 * ("FULL", "1/2") with a staff-typed shortfall in litres. Nothing ever
 * compared the two handovers, so "fuel usage can be tracked" was never
 * actually true — the numbers existed only as whatever a member of staff
 * decided to type. Here the tier is turned into a quantity against the
 * vehicle's tank capacity, and the pickup→return drop becomes a measured
 * shortfall rather than an assertion.
 */

/** The tank-level tiers the handover checklist offers. Each maps to the
 * fraction of the tank it represents. */
export const FUEL_LEVEL_TIERS = ['FULL', '3/4', '1/2', '1/4', 'EMPTY'] as const;
export type FuelLevelTier = (typeof FUEL_LEVEL_TIERS)[number];

export const FUEL_TIER_FRACTIONS: Record<FuelLevelTier, number> = {
  FULL: 1,
  '3/4': 0.75,
  '1/2': 0.5,
  '1/4': 0.25,
  EMPTY: 0,
};

/**
 * Parses a staff-typed fuel tier into one of the canonical tiers.
 *
 * The tier used to be a free-text `<Input>`, so real values found in the
 * database include "full", "Full", "3/4", "3/4 tank", "1/2" and "EMPTY".
 * Anything unrecognised returns null rather than throwing: an inspection
 * must still be filed if someone writes something odd on the checklist.
 */
export const parseFuelTier = (value: string | null | undefined): FuelLevelTier | null => {
  if (!value) return null;
  const normalized = value.trim().toUpperCase();
  if ((FUEL_LEVEL_TIERS as readonly string[]).includes(normalized)) {
    return normalized as FuelLevelTier;
  }
  // "FULL TANK" / "3/4 TANK" / "TANK FULL" — the qualifiers staff add.
  const withoutTank = normalized.replace(/\bTANK\b/g, '').trim();
  if ((FUEL_LEVEL_TIERS as readonly string[]).includes(withoutTank)) {
    return withoutTank as FuelLevelTier;
  }
  // A bare fraction typed as a decimal ("0.5", "0.75") — the same reading
  // in the other notation.
  const asFraction = Number(normalized);
  if (Number.isFinite(asFraction) && asFraction >= 0 && asFraction <= 1) {
    const match = FUEL_LEVEL_TIERS.find((tier) => FUEL_TIER_FRACTIONS[tier] === asFraction);
    if (match) return match;
  }
  return null;
};

/** The label shown on the checklist dropdown for each tier. */
export const FUEL_TIER_LABELS: Record<FuelLevelTier, string> = {
  FULL: 'Full',
  '3/4': 'Three-quarters (3/4)',
  '1/2': 'Half (1/2)',
  '1/4': 'One-quarter (1/4)',
  EMPTY: 'Empty',
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

/**
 * The litres a tier represents, given the vehicle's tank capacity.
 *
 * Returns null when the capacity is unknown (a tier with no capacity is
 * still a perfectly good record — it just cannot be turned into litres)
 * or when the tier itself is unrecognised.
 */
export const litresForTier = (
  tier: string | null | undefined,
  tankCapacityLitres: number | null | undefined,
): number | null => {
  const parsed = parseFuelTier(tier);
  if (!parsed) return null;
  if (
    tankCapacityLitres == null ||
    !Number.isFinite(tankCapacityLitres) ||
    tankCapacityLitres <= 0
  ) {
    return null;
  }
  return round2(tankCapacityLitres * FUEL_TIER_FRACTIONS[parsed]);
};

/**
 * The fuel state at a handover, combining whatever the staff actually
 * measured with whatever can be derived from the tier.
 *
 * `litres` is the measurement staff took at the pump if there was one —
 * it is always preferred over the tier-derived estimate, because a
 * tier reading is a guess to the nearest quarter-tank. `tierLitres` is
 * the estimate.
 */
export type FuelReading = {
  tier: FuelLevelTier | null;
  /** Litres measured directly, if staff entered them. */
  litres: number | null;
  /** Litres implied by the tier and the tank capacity. */
  tierLitres: number | null;
};

/**
 * Resolves the effective litres for a reading: the direct measurement
 * when there is one, otherwise the tier estimate.
 */
export const effectiveLitres = (reading: FuelReading): number | null => {
  if (reading.litres != null) return reading.litres;
  return reading.tierLitres;
};

export type FuelUsage = {
  /** Litres the customer used during the rental. Null when it could not
   * be measured (no numeric reading at either end). */
  consumedLitres: number | null;
  /** Litres the customer failed to return — the measured shortfall.
   * Null when it could not be measured. */
  shortfallLitres: number | null;
  /** Litres below the level the vehicle was handed over at. Positive when
   * the customer returned it lower than they received it, negative when
   * they returned it higher. */
  deltaLitres: number | null;
};

export type DeriveFuelUsageArgs = {
  pickup: FuelReading;
  return: FuelReading;
};

/**
 * Derives what the customer consumed and what they failed to return.
 *
 * The shortfall is the drop from the level the vehicle was handed over AT
 * to the level it came back at — not from a full tank. A customer handed
 * a half-full car and returned it empty has returned it exactly as they
 * received it, and owes nothing; a customer handed a full car and
 * returned it a quarter down owes a quarter tank.
 *
 * Both ends must be measurable in litres for either figure to exist. When
 * they are not, everything is null and the caller falls back to whatever
 * the staff member entered by hand.
 */
export const deriveFuelUsage = ({
  pickup,
  return: returnReading,
}: DeriveFuelUsageArgs): FuelUsage => {
  const pickupLitres = effectiveLitres(pickup);
  const returnLitres = effectiveLitres(returnReading);
  if (pickupLitres == null || returnLitres == null) {
    return { consumedLitres: null, shortfallLitres: null, deltaLitres: null };
  }

  // Consumed = what went in minus what is still there. Negative when the
  // tank gained fuel (the branch refuelled mid-rental), which is not
  // consumption — clamp it to zero so the number always means "used".
  const consumed = round2(Math.max(0, pickupLitres - returnLitres));

  // Shortfall = how far below the handover level the vehicle came back.
  // Zero or negative means the customer returned it at or above the level
  // they received it, so there is nothing to charge.
  const delta = round2(pickupLitres - returnLitres);
  const shortfall = Math.max(0, delta);

  return {
    consumedLitres: consumed,
    shortfallLitres: round2(shortfall),
    deltaLitres: delta,
  };
};

/**
 * Litres per 100 km — the fleet's fuel-economy figure.
 *
 * Null when either the litres or the distance is missing or zero: a
 * vehicle that did not move has no economy to speak of, and dividing by
 * zero would produce Infinity.
 */
export const litresPer100Km = (
  consumedLitres: number | null,
  kmDriven: number | null,
): number | null => {
  if (consumedLitres == null || kmDriven == null) return null;
  if (consumedLitres <= 0 || kmDriven <= 0) return null;
  return round2((consumedLitres / kmDriven) * 100);
};

const round2 = (value: number): number => Math.round(value * 100) / 100;
