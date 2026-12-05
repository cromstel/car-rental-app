/**
 * Pricing calculator — PRD §6.4. Turns a vehicle's configured rates and a
 * rental period into a full, line-by-line price breakdown: per-day rates
 * with weekend/holiday multipliers, multi-day discount tiers, one-way
 * transfer fee, security deposit, and tax (delegated to lib/tax, which
 * reads whatever Finance/Billing Admin has declared active — §6.4a).
 *
 * Also handles the at-return extra charges of PRD §6.10 (late return,
 * excess mileage, cleaning, fuel shortfall).
 *
 * Deliberately pure / framework-free (no Prisma import) so it's trivially
 * unit-testable per IMPLEMENT.md §8, exactly like lib/tax — see
 * tests/unit/pricing-calculator.test.ts. Nothing here reads config from
 * code constants: every rate is passed in by the caller, which reads it
 * from VehicleType/Vehicle/FeeRule rows that admins maintain themselves.
 *
 * TWO RULES THE PRD DOESN'T SPELL OUT, decided here and flagged in
 * PROGRESS.md rather than silently buried:
 *
 *   1. A day that is BOTH a weekend and a public holiday takes the HIGHER
 *      of the two multipliers — they do not compound. Compounding would
 *      mean a Christmas-Day-on-a-Saturday rental silently costing
 *      weekend × holiday (e.g. 1.25 × 1.5 = 1.875×), which reads as a
 *      billing bug to a customer even when it's intentional.
 *   2. A partial day counts as a full rental day (rounded up), which is
 *      standard car-rental practice; a rental is never zero days.
 */

import { calculateTax, type ActiveTaxRule, type TaxBreakdownLine } from '@/lib/tax';
import { isGhanaPublicHoliday, isWeekend, toUtcDateKey } from '@/lib/holidays/ghana';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const round2 = (value: number): number => Math.round(value * 100) / 100;

export type DiscountTier = {
  /** Minimum rental length in days for this tier to apply, e.g. 7. */
  minDays: number;
  /** Percentage off the rental subtotal, e.g. 10 for "7+ days = 10% off". */
  discountPct: number;
};

export type VehicleRates = {
  /** VehicleType.baseDailyRateGhs, or Vehicle.dailyRateOverrideGhs when set. */
  baseDailyRateGhs: number;
  /** VehicleType.weekendMultiplier, e.g. 1.25. 1 = no weekend uplift. */
  weekendMultiplier: number;
  /** VehicleType.holidayMultiplier, e.g. 1.5. 1 = no holiday uplift. */
  holidayMultiplier: number;
  /** VehicleType.depositGhs — refundable, never taxed (see below). */
  depositGhs: number;
  /** VehicleType.discountTiers; may be empty. */
  discountTiers: DiscountTier[];
};

export type RentalDayLine = {
  /** UTC calendar day, `YYYY-MM-DD`. */
  date: string;
  rateGhs: number;
  multiplier: number;
  /** Why this day's multiplier was applied — shown in the price breakdown. */
  reason: 'standard' | 'weekend' | 'holiday';
};

export type RentalQuote = {
  days: number;
  dayLines: RentalDayLine[];
  /** Sum of the per-day rates, before any discount. */
  subtotalGhs: number;
  appliedDiscountPct: number;
  /** Multi-day discount-tier amount only (PRD §6.4) — NOT loyalty. */
  discountGhs: number;
  /** Loyalty-points redemption, applied on top of `discountGhs` (§6.11). */
  loyaltyDiscountGhs: number;
  /** discountGhs + loyaltyDiscountGhs — every price reduction on the rental. */
  totalDiscountGhs: number;
  oneWayFeeGhs: number;
  /** What tax is charged on — discounted rental + one-way fee (PRD §6.4a). */
  taxableAmountGhs: number;
  taxLines: TaxBreakdownLine[];
  totalTaxGhs: number;
  /** Rental charge + fees + tax. Excludes the refundable deposit. */
  totalGhs: number;
  /** Refundable — held, not earned. Never taxed. */
  depositGhs: number;
  /** What the customer actually pays at booking: totalGhs + deposit. */
  totalDueAtBookingGhs: number;
};

export type QuoteRentalArgs = {
  startDate: Date;
  endDate: Date;
  rates: VehicleRates;
  /** PRD §6.2 — charged only when drop-off branch differs from pickup. */
  oneWayFeeGhs?: number;
  /** Only rules with `active = true`. Empty for CIT's current state (§6.4a). */
  activeTaxRules?: ActiveTaxRule[];
  /**
   * Loyalty redemption applied ON TOP of the multi-day discount — PRD §6.11
   * / TODO-CHECKLIST.md §10. The two discounts compose additively and both
   * reduce the same taxable base (see the header note on composition):
   *   taxable = subtotal − multiDayDiscount − loyaltyDiscount + oneWayFee
   * A `loyaltyDiscountGhs` above `subtotalGhs − discountGhs` would make the
   * taxable base negative; callers are expected to have validated the
   * redemption against the cap (lib/loyalty `validatePointsRedemption`)
   * before calling, and this function clamps at zero rather than producing a
   * negative charge.
   */
  loyaltyDiscountGhs?: number;
};

/**
 * Rental length in days. A partial day counts as a full day (see the
 * header note); a rental is never zero days.
 */
export const rentalDayCount = (startDate: Date, endDate: Date): number => {
  const ms = endDate.getTime() - startDate.getTime();
  if (Number.isNaN(ms)) throw new Error('startDate and endDate must be valid dates');
  if (ms <= 0) throw new Error('endDate must be after startDate');
  return Math.max(1, Math.ceil(ms / MS_PER_DAY));
};

/**
 * Pick the best-qualifying discount tier — the highest `minDays` the
 * rental length actually reaches. Tiers do not stack.
 */
export const resolveDiscountPct = (days: number, tiers: DiscountTier[]): number => {
  const qualifying = tiers.filter((tier) => days >= tier.minDays);
  if (qualifying.length === 0) return 0;
  return qualifying.reduce((best, tier) => (tier.minDays > best.minDays ? tier : best)).discountPct;
};

const dayMultiplier = (
  date: Date,
  rates: VehicleRates,
): { multiplier: number; reason: RentalDayLine['reason'] } => {
  const holiday = isGhanaPublicHoliday(date);
  const weekend = isWeekend(date);

  if (holiday && weekend) {
    // Higher of the two wins — never compounded. See the header note.
    return rates.holidayMultiplier >= rates.weekendMultiplier
      ? { multiplier: rates.holidayMultiplier, reason: 'holiday' }
      : { multiplier: rates.weekendMultiplier, reason: 'weekend' };
  }
  if (holiday) return { multiplier: rates.holidayMultiplier, reason: 'holiday' };
  if (weekend) return { multiplier: rates.weekendMultiplier, reason: 'weekend' };
  return { multiplier: 1, reason: 'standard' };
};

/** Full price breakdown for a rental — PRD §6.4, §6.4a, §6.5 (the
 * "price breakdown preview before confirmation" the booking flow shows). */
export const quoteRental = ({
  startDate,
  endDate,
  rates,
  oneWayFeeGhs = 0,
  activeTaxRules = [],
  loyaltyDiscountGhs = 0,
}: QuoteRentalArgs): RentalQuote => {
  if (rates.baseDailyRateGhs < 0) throw new Error('baseDailyRateGhs must not be negative');
  if (oneWayFeeGhs < 0) throw new Error('oneWayFeeGhs must not be negative');
  if (loyaltyDiscountGhs < 0) throw new Error('loyaltyDiscountGhs must not be negative');

  const days = rentalDayCount(startDate, endDate);

  const dayLines: RentalDayLine[] = Array.from({ length: days }, (_unused, index) => {
    const date = new Date(startDate.getTime() + index * MS_PER_DAY);
    const { multiplier, reason } = dayMultiplier(date, rates);
    return {
      date: toUtcDateKey(date),
      rateGhs: round2(rates.baseDailyRateGhs * multiplier),
      multiplier,
      reason,
    };
  });

  const subtotalGhs = round2(dayLines.reduce((sum, line) => sum + line.rateGhs, 0));
  const appliedDiscountPct = resolveDiscountPct(days, rates.discountTiers);
  const discountGhs = round2(subtotalGhs * (appliedDiscountPct / 100));

  // Loyalty redemption composes ON TOP of the multi-day discount: both are
  // subtracted from the same subtotal, and the redemption is capped at the
  // subtotal less the tier discount so the taxable base can never go
  // negative (the caller's cap check in lib/loyalty is the real guard; this
  // clamp only keeps the arithmetic sane).
  const loyaltyDiscount = round2(
    Math.min(loyaltyDiscountGhs, Math.max(0, subtotalGhs - discountGhs)),
  );

  // Tax applies to the discounted rental plus the one-way service fee.
  // The deposit is refundable — held, not earned — so it is never part of
  // the taxable value and never part of revenue.
  const taxableAmountGhs = round2(subtotalGhs - discountGhs - loyaltyDiscount + oneWayFeeGhs);
  const tax = calculateTax(taxableAmountGhs, activeTaxRules);
  const { totalGhs } = tax;

  return {
    days,
    dayLines,
    subtotalGhs,
    appliedDiscountPct,
    discountGhs,
    loyaltyDiscountGhs: loyaltyDiscount,
    totalDiscountGhs: round2(discountGhs + loyaltyDiscount),
    oneWayFeeGhs: round2(oneWayFeeGhs),
    taxableAmountGhs,
    taxLines: tax.taxLines,
    totalTaxGhs: tax.totalTaxGhs,
    totalGhs,
    depositGhs: round2(rates.depositGhs),
    totalDueAtBookingGhs: round2(totalGhs + rates.depositGhs),
  };
};

/** Configured extra-fee rates — PRD §6.4's "Extra fees" list. Read from
 * `FeeRule` rows, never hard-coded here. */
export type ExtraFeeRates = {
  lateReturnPerHourGhs: number;
  excessMileagePerKmGhs: number;
  /** Mileage allowance included in the daily rate, per rental day. */
  includedKmPerDay: number;
  cleaningFeeGhs: number;
  fuelShortfallPerLitreGhs: number;
  /** Hours past the scheduled return before late fees start. */
  lateReturnGraceHours: number;
};

export type ReturnCondition = {
  rentalDays: number;
  hoursLate: number;
  kmDriven: number;
  needsCleaning: boolean;
  fuelShortfallLitres: number;
};

export type ExtraFeeLine = {
  code: 'LATE_RETURN' | 'EXCESS_MILEAGE' | 'CLEANING' | 'FUEL_SHORTFALL';
  label: string;
  quantity: number;
  unitRateGhs: number;
  amountGhs: number;
};

export type ExtraFeeResult = {
  lines: ExtraFeeLine[];
  totalGhs: number;
};

/**
 * Extra charges assessed at return — PRD §6.10, using the §6.4 fee
 * configuration. Returns only the fees that actually apply, so an
 * uneventful return produces an empty list rather than four zero lines.
 *
 * Late hours are billed whole: any part of an hour past the grace window
 * counts as a full hour, matching how the daily rate rounds up.
 */
export const calculateExtraFees = (
  condition: ReturnCondition,
  rates: ExtraFeeRates,
): ExtraFeeResult => {
  if (condition.rentalDays < 1) throw new Error('rentalDays must be at least 1');
  if (condition.kmDriven < 0) throw new Error('kmDriven must not be negative');
  if (condition.fuelShortfallLitres < 0) {
    throw new Error('fuelShortfallLitres must not be negative');
  }

  const lines: ExtraFeeLine[] = [];

  const billableLateHours = Math.max(
    0,
    Math.ceil(condition.hoursLate - rates.lateReturnGraceHours),
  );
  if (billableLateHours > 0 && rates.lateReturnPerHourGhs > 0) {
    lines.push({
      code: 'LATE_RETURN',
      label: 'Late return',
      quantity: billableLateHours,
      unitRateGhs: rates.lateReturnPerHourGhs,
      amountGhs: round2(billableLateHours * rates.lateReturnPerHourGhs),
    });
  }

  const includedKm = rates.includedKmPerDay * condition.rentalDays;
  const excessKm = Math.max(0, round2(condition.kmDriven - includedKm));
  if (excessKm > 0 && rates.excessMileagePerKmGhs > 0) {
    lines.push({
      code: 'EXCESS_MILEAGE',
      label: `Excess mileage (${includedKm} km included)`,
      quantity: excessKm,
      unitRateGhs: rates.excessMileagePerKmGhs,
      amountGhs: round2(excessKm * rates.excessMileagePerKmGhs),
    });
  }

  if (condition.needsCleaning && rates.cleaningFeeGhs > 0) {
    lines.push({
      code: 'CLEANING',
      label: 'Cleaning',
      quantity: 1,
      unitRateGhs: rates.cleaningFeeGhs,
      amountGhs: round2(rates.cleaningFeeGhs),
    });
  }

  if (condition.fuelShortfallLitres > 0 && rates.fuelShortfallPerLitreGhs > 0) {
    lines.push({
      code: 'FUEL_SHORTFALL',
      label: 'Refuelling',
      quantity: condition.fuelShortfallLitres,
      unitRateGhs: rates.fuelShortfallPerLitreGhs,
      amountGhs: round2(condition.fuelShortfallLitres * rates.fuelShortfallPerLitreGhs),
    });
  }

  return {
    lines,
    totalGhs: round2(lines.reduce((sum, line) => sum + line.amountGhs, 0)),
  };
};

/**
 * Settle the security deposit at return — PRD §6.10. For card/MoMo/cash
 * bookings the deposit is refunded net of extra charges; a shortfall is
 * still owed. Corporate/invoice bookings never hold a cash deposit, so
 * extra charges go to the next invoice instead — the caller decides which
 * path applies and this returns the numbers for the cash path.
 */
export const settleDeposit = (
  depositGhs: number,
  extraChargesGhs: number,
): { refundGhs: number; stillOwedGhs: number } => {
  if (depositGhs < 0 || extraChargesGhs < 0) {
    throw new Error('depositGhs and extraChargesGhs must not be negative');
  }
  return {
    refundGhs: round2(Math.max(0, depositGhs - extraChargesGhs)),
    stillOwedGhs: round2(Math.max(0, extraChargesGhs - depositGhs)),
  };
};
