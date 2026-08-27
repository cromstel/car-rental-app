import type { DiscountTier, ExtraFeeRates, VehicleRates } from '@/lib/pricing';
import type { FeeRuleCode } from '@/types/fee';

/**
 * Maps `FeeRule` rows onto the plain rate object src/lib/pricing takes —
 * keeping the calculator itself free of any database or schema knowledge
 * (that's what makes it unit-testable without Prisma, per IMPLEMENT.md §8).
 *
 * Deliberately strict: a missing or inactive row is NOT silently defaulted
 * to zero. A zero late-return fee and an unconfigured late-return fee look
 * identical downstream but mean very different things, and quietly
 * charging a customer GHS 0 for returning a car two days late is the kind
 * of bug nobody notices until the money is gone. Callers get a clear error
 * naming exactly which codes are missing.
 */

export type FeeRuleRow = {
  code: string;
  amountGhs: number;
  active: boolean;
};

/** The subset of a `VehicleType` row pricing cares about. */
export type VehicleTypeRatesRow = {
  baseDailyRateGhs: number;
  weekendMultiplier: number;
  holidayMultiplier: number;
  depositGhs: number;
  discountTiers?: DiscountTier[];
};

/** The subset of a `Vehicle` row pricing cares about. */
export type VehicleRatesRow = {
  dailyRateOverrideGhs?: number | null;
};

/**
 * Which daily rate actually applies — PRD §6.4: "Daily rate set per vehicle
 * type… Optional per-vehicle overrides (e.g., a premium SUV priced above
 * the branch base rate)."
 *
 * The override wins whenever it is set. `null`/`undefined` means "no
 * override" and falls back to the type's base rate — but a stored 0 is
 * NOT treated as an override, because a free rental is far more likely to
 * be an empty form field than a deliberate price.
 */
export const resolveDailyRateGhs = (
  vehicle: VehicleRatesRow,
  vehicleType: VehicleTypeRatesRow,
): number => {
  const override = vehicle.dailyRateOverrideGhs;
  if (override === null || override === undefined || override === 0) {
    return vehicleType.baseDailyRateGhs;
  }
  return override;
};

/**
 * Build the calculator's rate object for a specific vehicle — resolving
 * the per-vehicle override against its type's base rate, and taking
 * deposit, multipliers and discount tiers from the type (PRD §6.4).
 *
 * This is the one place that resolution happens, so the booking flow (§5),
 * the return/extra-charges flow (§6.10) and any price preview all price
 * the same vehicle identically.
 */
export const toVehicleRates = (
  vehicle: VehicleRatesRow,
  vehicleType: VehicleTypeRatesRow,
): VehicleRates => ({
  baseDailyRateGhs: resolveDailyRateGhs(vehicle, vehicleType),
  weekendMultiplier: vehicleType.weekendMultiplier,
  holidayMultiplier: vehicleType.holidayMultiplier,
  depositGhs: vehicleType.depositGhs,
  discountTiers: vehicleType.discountTiers ?? [],
});

const REQUIRED_CODES: FeeRuleCode[] = [
  'LATE_RETURN_PER_HOUR',
  'LATE_RETURN_GRACE_HOURS',
  'EXCESS_MILEAGE_PER_KM',
  'INCLUDED_KM_PER_DAY',
  'CLEANING',
  'FUEL_SHORTFALL_PER_LITRE',
];

export class MissingFeeConfigError extends Error {
  readonly missingCodes: string[];

  constructor(missingCodes: string[]) {
    super(
      `Extra-fee configuration is incomplete — no active FeeRule for: ${missingCodes.join(', ')}. ` +
        'Set these in the admin Pricing screen (PRD §6.4) before assessing return charges.',
    );
    this.name = 'MissingFeeConfigError';
    this.missingCodes = missingCodes;
  }
}

/** Build the calculator's rate object from FeeRule rows. Throws if any
 * required fee is missing or inactive — see the note above. */
export const feeRulesToExtraFeeRates = (rows: FeeRuleRow[]): ExtraFeeRates => {
  const byCode = new Map(rows.filter((row) => row.active).map((row) => [row.code, row.amountGhs]));

  const missing = REQUIRED_CODES.filter((code) => !byCode.has(code));
  if (missing.length > 0) throw new MissingFeeConfigError(missing);

  return {
    lateReturnPerHourGhs: byCode.get('LATE_RETURN_PER_HOUR') as number,
    lateReturnGraceHours: byCode.get('LATE_RETURN_GRACE_HOURS') as number,
    excessMileagePerKmGhs: byCode.get('EXCESS_MILEAGE_PER_KM') as number,
    includedKmPerDay: byCode.get('INCLUDED_KM_PER_DAY') as number,
    cleaningFeeGhs: byCode.get('CLEANING') as number,
    fuelShortfallPerLitreGhs: byCode.get('FUEL_SHORTFALL_PER_LITRE') as number,
  };
};

/**
 * The one-way branch-transfer fee (PRD §6.2/§6.4), charged only when the
 * drop-off branch differs from pickup. Unlike the return-time fees above
 * this one is genuinely optional — an unconfigured or inactive rule means
 * CIT doesn't charge for one-way rentals, which is a coherent business
 * state — so it returns 0 rather than throwing.
 */
export const resolveOneWayFeeGhs = (
  rows: FeeRuleRow[],
  pickupBranchId: string,
  dropoffBranchId: string,
): number => {
  if (pickupBranchId === dropoffBranchId) return 0;
  const rule = rows.find((row) => row.code === 'ONE_WAY_TRANSFER' && row.active);
  return rule?.amountGhs ?? 0;
};
