import { describe, expect, it } from 'vitest';
import {
  feeRulesToExtraFeeRates,
  MissingFeeConfigError,
  resolveDailyRateGhs,
  resolveOneWayFeeGhs,
  toVehicleRates,
  type FeeRuleRow,
  type VehicleTypeRatesRow,
} from '@/lib/pricing/config';
import { quoteRental } from '@/lib/pricing';

const SUV_TYPE: VehicleTypeRatesRow = {
  baseDailyRateGhs: 600,
  weekendMultiplier: 1.25,
  holidayMultiplier: 1.5,
  depositGhs: 1000,
  discountTiers: [{ minDays: 7, discountPct: 10 }],
};

const COMPLETE_ROWS: FeeRuleRow[] = [
  { code: 'LATE_RETURN_PER_HOUR', amountGhs: 40, active: true },
  { code: 'LATE_RETURN_GRACE_HOURS', amountGhs: 1, active: true },
  { code: 'EXCESS_MILEAGE_PER_KM', amountGhs: 2.5, active: true },
  { code: 'INCLUDED_KM_PER_DAY', amountGhs: 200, active: true },
  { code: 'CLEANING', amountGhs: 120, active: true },
  { code: 'FUEL_SHORTFALL_PER_LITRE', amountGhs: 15, active: true },
  { code: 'ONE_WAY_TRANSFER', amountGhs: 250, active: true },
];

describe('feeRulesToExtraFeeRates', () => {
  it('maps a complete active configuration onto the calculator’s rate object', () => {
    expect(feeRulesToExtraFeeRates(COMPLETE_ROWS)).toEqual({
      lateReturnPerHourGhs: 40,
      lateReturnGraceHours: 1,
      excessMileagePerKmGhs: 2.5,
      includedKmPerDay: 200,
      cleaningFeeGhs: 120,
      fuelShortfallPerLitreGhs: 15,
    });
  });

  it('throws naming the missing codes rather than defaulting them to zero', () => {
    // A silently-zeroed fee and a deliberately-zero fee are indistinguishable
    // downstream, so an incomplete configuration has to be loud.
    const incomplete = COMPLETE_ROWS.filter(
      (row) => row.code !== 'CLEANING' && row.code !== 'INCLUDED_KM_PER_DAY',
    );
    expect(() => feeRulesToExtraFeeRates(incomplete)).toThrow(MissingFeeConfigError);
    try {
      feeRulesToExtraFeeRates(incomplete);
    } catch (error) {
      expect((error as MissingFeeConfigError).missingCodes).toEqual([
        'INCLUDED_KM_PER_DAY',
        'CLEANING',
      ]);
    }
  });

  it('treats an inactive rule as missing, not as zero', () => {
    const withInactiveCleaning = COMPLETE_ROWS.map((row) =>
      row.code === 'CLEANING' ? { ...row, active: false } : row,
    );
    expect(() => feeRulesToExtraFeeRates(withInactiveCleaning)).toThrow(MissingFeeConfigError);
  });

  it('accepts a genuinely zero fee that is configured and active', () => {
    const freeCleaning = COMPLETE_ROWS.map((row) =>
      row.code === 'CLEANING' ? { ...row, amountGhs: 0 } : row,
    );
    expect(feeRulesToExtraFeeRates(freeCleaning).cleaningFeeGhs).toBe(0);
  });
});

describe('resolveDailyRateGhs — PRD §6.4 per-vehicle override', () => {
  it('uses the vehicle type’s base rate when no override is set', () => {
    expect(resolveDailyRateGhs({}, SUV_TYPE)).toBe(600);
    expect(resolveDailyRateGhs({ dailyRateOverrideGhs: null }, SUV_TYPE)).toBe(600);
  });

  it('uses the per-vehicle override when one is set', () => {
    expect(resolveDailyRateGhs({ dailyRateOverrideGhs: 850 }, SUV_TYPE)).toBe(850);
  });

  it('allows an override BELOW the base rate, not just above it', () => {
    // The PRD's example is a premium SUV priced above base, but nothing
    // says an override may only increase the price — an older vehicle
    // discounted below its type is equally legitimate.
    expect(resolveDailyRateGhs({ dailyRateOverrideGhs: 450 }, SUV_TYPE)).toBe(450);
  });

  it('treats a stored 0 as "no override" rather than a free rental', () => {
    // Far likelier to be an empty number field than a deliberate price.
    expect(resolveDailyRateGhs({ dailyRateOverrideGhs: 0 }, SUV_TYPE)).toBe(600);
  });
});

describe('toVehicleRates', () => {
  it('carries the type’s deposit, multipliers and tiers alongside the resolved rate', () => {
    expect(toVehicleRates({ dailyRateOverrideGhs: 850 }, SUV_TYPE)).toEqual({
      baseDailyRateGhs: 850,
      weekendMultiplier: 1.25,
      holidayMultiplier: 1.5,
      depositGhs: 1000,
      discountTiers: [{ minDays: 7, discountPct: 10 }],
    });
  });

  it('defaults to an empty tier list when the type has none loaded', () => {
    const { discountTiers, ...rest } = SUV_TYPE;
    expect(discountTiers).toBeDefined(); // guard: the fixture really does have tiers
    expect(toVehicleRates({}, rest).discountTiers).toEqual([]);
  });

  it('feeds straight into quoteRental so an override actually changes the price', () => {
    // The wiring that matters: a premium vehicle must price differently
    // from its type's base rate end-to-end, not just in isolation.
    const period = {
      startDate: new Date('2026-09-07T00:00:00Z'),
      endDate: new Date('2026-09-10T00:00:00Z'),
    };
    const base = quoteRental({ ...period, rates: toVehicleRates({}, SUV_TYPE) });
    const premium = quoteRental({
      ...period,
      rates: toVehicleRates({ dailyRateOverrideGhs: 850 }, SUV_TYPE),
    });

    expect(base.subtotalGhs).toBe(1800);
    expect(premium.subtotalGhs).toBe(2550);
    // Deposit comes from the type either way — an override changes the
    // daily rate, not what's held against damage.
    expect(premium.depositGhs).toBe(1000);
    expect(base.depositGhs).toBe(1000);
  });
});

describe('resolveOneWayFeeGhs', () => {
  it('charges nothing when pickup and drop-off are the same branch', () => {
    expect(resolveOneWayFeeGhs(COMPLETE_ROWS, 'branch-a', 'branch-a')).toBe(0);
  });

  it('charges the configured fee for a one-way rental', () => {
    expect(resolveOneWayFeeGhs(COMPLETE_ROWS, 'branch-a', 'branch-b')).toBe(250);
  });

  it('treats an unconfigured or inactive one-way fee as "not charged", not an error', () => {
    // Unlike the return-time fees, "CIT doesn't charge for one-way" is a
    // coherent business state rather than a misconfiguration.
    const withoutOneWay = COMPLETE_ROWS.filter((row) => row.code !== 'ONE_WAY_TRANSFER');
    expect(resolveOneWayFeeGhs(withoutOneWay, 'branch-a', 'branch-b')).toBe(0);

    const inactiveOneWay = COMPLETE_ROWS.map((row) =>
      row.code === 'ONE_WAY_TRANSFER' ? { ...row, active: false } : row,
    );
    expect(resolveOneWayFeeGhs(inactiveOneWay, 'branch-a', 'branch-b')).toBe(0);
  });
});
