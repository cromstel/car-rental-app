import { describe, expect, it } from 'vitest';
import {
  calculateExtraFees,
  quoteRental,
  rentalDayCount,
  resolveDiscountPct,
  settleDeposit,
  type ExtraFeeRates,
  type VehicleRates,
} from '@/lib/pricing';
import type { ActiveTaxRule } from '@/lib/tax';

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

// A representative Salon-type configuration (PRD §6.3/§6.4). Every number
// here is test data, not a default — the calculator hard-codes nothing.
const RATES: VehicleRates = {
  baseDailyRateGhs: 300,
  weekendMultiplier: 1.25,
  holidayMultiplier: 1.5,
  depositGhs: 500,
  discountTiers: [
    { minDays: 7, discountPct: 10 },
    { minDays: 14, discountPct: 20 },
  ],
};

describe('rentalDayCount', () => {
  it('counts whole days', () => {
    expect(rentalDayCount(utc('2026-09-07'), utc('2026-09-10'))).toBe(3);
  });

  it('rounds a partial day up to a full rental day', () => {
    // Mon 09:00 → Tue 15:00 is 30 hours: one full day plus a part-day,
    // billed as 2 (standard car-rental practice, see lib/pricing header).
    const start = new Date('2026-09-07T09:00:00Z');
    const end = new Date('2026-09-08T15:00:00Z');
    expect(rentalDayCount(start, end)).toBe(2);
  });

  it('rejects a return date at or before the pickup date', () => {
    expect(() => rentalDayCount(utc('2026-09-10'), utc('2026-09-07'))).toThrow();
    expect(() => rentalDayCount(utc('2026-09-07'), utc('2026-09-07'))).toThrow();
  });
});

describe('resolveDiscountPct', () => {
  it('applies no discount below the lowest tier', () => {
    expect(resolveDiscountPct(6, RATES.discountTiers)).toBe(0);
  });

  it('applies the tier once its minimum is reached', () => {
    expect(resolveDiscountPct(7, RATES.discountTiers)).toBe(10);
  });

  it('picks the highest qualifying tier rather than stacking tiers', () => {
    // 14 days qualifies for both 7+ and 14+; the answer is 20, not 30.
    expect(resolveDiscountPct(14, RATES.discountTiers)).toBe(20);
    expect(resolveDiscountPct(30, RATES.discountTiers)).toBe(20);
  });

  it('handles an empty tier list', () => {
    expect(resolveDiscountPct(30, [])).toBe(0);
  });
});

describe('quoteRental — day rates and multipliers', () => {
  it('charges the plain daily rate for a midweek rental', () => {
    // Mon 7 – Wed 9 Sep 2026, no holidays in that window.
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-10'),
      rates: RATES,
    });
    expect(quote.days).toBe(3);
    expect(quote.dayLines.every((line) => line.reason === 'standard')).toBe(true);
    expect(quote.subtotalGhs).toBe(900);
  });

  it('applies the weekend multiplier to Saturday and Sunday only', () => {
    // Fri 11 → Mon 14 Sep 2026: Fri standard, Sat + Sun at 1.25.
    const quote = quoteRental({
      startDate: utc('2026-09-11'),
      endDate: utc('2026-09-14'),
      rates: RATES,
    });
    expect(quote.dayLines.map((line) => line.reason)).toEqual(['standard', 'weekend', 'weekend']);
    expect(quote.subtotalGhs).toBe(300 + 375 + 375);
  });

  it('applies the holiday multiplier on a public holiday that is a weekday', () => {
    // Christmas Day 2026 falls on a Friday.
    const quote = quoteRental({
      startDate: utc('2026-12-25'),
      endDate: utc('2026-12-26'),
      rates: RATES,
    });
    expect(quote.dayLines[0].reason).toBe('holiday');
    expect(quote.dayLines[0].rateGhs).toBe(450);
  });

  it('takes the HIGHER multiplier — never compounds — when a holiday falls on a weekend', () => {
    // Boxing Day 2026 falls on a Saturday. Compounding would give
    // 300 × 1.25 × 1.5 = 562.50; the rule is the higher of the two.
    const quote = quoteRental({
      startDate: utc('2026-12-26'),
      endDate: utc('2026-12-27'),
      rates: RATES,
    });
    expect(quote.dayLines[0].multiplier).toBe(1.5);
    expect(quote.dayLines[0].reason).toBe('holiday');
    expect(quote.dayLines[0].rateGhs).toBe(450);
    expect(quote.subtotalGhs).not.toBe(562.5);
  });

  it('uses the weekend multiplier when it is the higher of the two', () => {
    const weekendHeavyRates: VehicleRates = {
      ...RATES,
      weekendMultiplier: 2,
      holidayMultiplier: 1.5,
    };
    const quote = quoteRental({
      startDate: utc('2026-12-26'), // Boxing Day, a Saturday
      endDate: utc('2026-12-27'),
      rates: weekendHeavyRates,
    });
    expect(quote.dayLines[0].multiplier).toBe(2);
    expect(quote.dayLines[0].reason).toBe('weekend');
  });
});

describe('quoteRental — discounts, fees, deposit and tax', () => {
  it('applies the multi-day discount to the rental subtotal', () => {
    // Mon 7 → Mon 14 Sep 2026 = 7 days: 5 weekdays (1500) + Sat/Sun (750).
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-14'),
      rates: RATES,
    });
    expect(quote.days).toBe(7);
    expect(quote.subtotalGhs).toBe(2250);
    expect(quote.appliedDiscountPct).toBe(10);
    expect(quote.discountGhs).toBe(225);
    expect(quote.taxableAmountGhs).toBe(2025);
    expect(quote.totalGhs).toBe(2025);
  });

  it('adds the one-way transfer fee into the taxable amount', () => {
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-10'),
      rates: RATES,
      oneWayFeeGhs: 150,
    });
    expect(quote.oneWayFeeGhs).toBe(150);
    expect(quote.taxableAmountGhs).toBe(1050);
    expect(quote.totalGhs).toBe(1050);
  });

  it('keeps the refundable deposit out of both tax and the rental total', () => {
    const activeTaxRules: ActiveTaxRule[] = [{ name: 'VAT', ratePct: 15 }];
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-10'),
      rates: RATES,
      activeTaxRules,
    });
    // Taxed on 900, not on 900 + the 500 deposit.
    expect(quote.taxableAmountGhs).toBe(900);
    expect(quote.totalTaxGhs).toBe(135);
    expect(quote.totalGhs).toBe(1035);
    expect(quote.depositGhs).toBe(500);
    expect(quote.totalDueAtBookingGhs).toBe(1535);
  });

  it('shows no tax lines in CIT’s current state, with all rules inactive (PRD §6.4a)', () => {
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-10'),
      rates: RATES,
    });
    expect(quote.taxLines).toEqual([]);
    expect(quote.totalTaxGhs).toBe(0);
    expect(quote.totalGhs).toBe(quote.taxableAmountGhs);
  });

  it('applies VAT + NHIL + GETFund to the discounted amount when all three are active', () => {
    const activeTaxRules: ActiveTaxRule[] = [
      { name: 'VAT', ratePct: 15 },
      { name: 'NHIL', ratePct: 2.5 },
      { name: 'GETFund', ratePct: 2.5 },
    ];
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-14'),
      rates: RATES,
      activeTaxRules,
    });
    expect(quote.taxableAmountGhs).toBe(2025);
    // Each levy is rounded to pesewas on its own line, because that is what
    // a GRA-format invoice displays and what is remitted per levy:
    //   VAT     2025 × 15%  = 303.75
    //   NHIL    2025 × 2.5% =  50.625 → 50.63
    //   GETFund 2025 × 2.5% =  50.625 → 50.63
    // which sums to 405.01, NOT the 405.00 a flat 20% shortcut would give.
    // The invoice total must equal the sum of its own visible lines — see
    // the invariant test below — so 405.01 is the correct answer here and
    // 405.00 would be the bug.
    expect(quote.taxLines.map((line) => line.amountGhs)).toEqual([303.75, 50.63, 50.63]);
    expect(quote.totalTaxGhs).toBe(405.01);
    expect(quote.totalGhs).toBe(2430.01);
  });

  it('always reports a tax total equal to the sum of its own tax lines', () => {
    // The invariant that matters on an invoice: whatever rounding happens,
    // the lines a customer can read must add up to the total they are
    // charged. Exercised across amounts chosen to land on half-pesewas.
    const activeTaxRules: ActiveTaxRule[] = [
      { name: 'VAT', ratePct: 15 },
      { name: 'NHIL', ratePct: 2.5 },
      { name: 'GETFund', ratePct: 2.5 },
    ];
    const awkwardRates = [123.45, 199.99, 333.33, 675, 1012.5];

    awkwardRates.forEach((baseDailyRateGhs) => {
      const quote = quoteRental({
        startDate: utc('2026-09-07'),
        endDate: utc('2026-09-10'),
        rates: { ...RATES, baseDailyRateGhs, discountTiers: [] },
        activeTaxRules,
      });
      const summedLines =
        Math.round(quote.taxLines.reduce((sum, line) => sum + line.amountGhs, 0) * 100) / 100;
      expect(quote.totalTaxGhs).toBe(summedLines);
      expect(quote.totalGhs).toBe(Math.round((quote.taxableAmountGhs + summedLines) * 100) / 100);
    });
  });

  it('honours a per-vehicle rate override by simply taking the rate it is given', () => {
    const premiumSuv: VehicleRates = { ...RATES, baseDailyRateGhs: 850 };
    const quote = quoteRental({
      startDate: utc('2026-09-07'),
      endDate: utc('2026-09-10'),
      rates: premiumSuv,
    });
    expect(quote.subtotalGhs).toBe(2550);
  });

  it('rejects negative rates and fees', () => {
    expect(() =>
      quoteRental({
        startDate: utc('2026-09-07'),
        endDate: utc('2026-09-10'),
        rates: { ...RATES, baseDailyRateGhs: -1 },
      }),
    ).toThrow();
    expect(() =>
      quoteRental({
        startDate: utc('2026-09-07'),
        endDate: utc('2026-09-10'),
        rates: RATES,
        oneWayFeeGhs: -1,
      }),
    ).toThrow();
  });
});

const FEE_RATES: ExtraFeeRates = {
  lateReturnPerHourGhs: 40,
  excessMileagePerKmGhs: 2.5,
  includedKmPerDay: 200,
  cleaningFeeGhs: 120,
  fuelShortfallPerLitreGhs: 15,
  lateReturnGraceHours: 1,
};

const CLEAN_RETURN = {
  rentalDays: 3,
  hoursLate: 0,
  kmDriven: 400,
  needsCleaning: false,
  fuelShortfallLitres: 0,
};

describe('calculateExtraFees — PRD §6.10', () => {
  it('charges nothing for an uneventful return', () => {
    const result = calculateExtraFees(CLEAN_RETURN, FEE_RATES);
    expect(result.lines).toEqual([]);
    expect(result.totalGhs).toBe(0);
  });

  it('does not charge a late fee inside the grace window', () => {
    const result = calculateExtraFees({ ...CLEAN_RETURN, hoursLate: 0.5 }, FEE_RATES);
    expect(result.lines).toEqual([]);
  });

  it('bills part of an hour past the grace window as a whole hour', () => {
    // 3.5 hours late, 1 hour grace → 2.5 billable → rounded up to 3.
    const result = calculateExtraFees({ ...CLEAN_RETURN, hoursLate: 3.5 }, FEE_RATES);
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0].code).toBe('LATE_RETURN');
    expect(result.lines[0].quantity).toBe(3);
    expect(result.totalGhs).toBe(120);
  });

  it('charges excess mileage only beyond the per-day allowance', () => {
    // 3 days × 200 km = 600 included; 750 driven → 150 excess at 2.50.
    const result = calculateExtraFees({ ...CLEAN_RETURN, kmDriven: 750 }, FEE_RATES);
    expect(result.lines[0].code).toBe('EXCESS_MILEAGE');
    expect(result.lines[0].quantity).toBe(150);
    expect(result.totalGhs).toBe(375);
  });

  it('charges nothing for mileage exactly at the allowance', () => {
    const result = calculateExtraFees({ ...CLEAN_RETURN, kmDriven: 600 }, FEE_RATES);
    expect(result.lines).toEqual([]);
  });

  it('sums every applicable fee', () => {
    const result = calculateExtraFees(
      {
        rentalDays: 3,
        hoursLate: 2, // 1 billable hour after grace → 40
        kmDriven: 700, // 100 km excess → 250
        needsCleaning: true, // 120
        fuelShortfallLitres: 10, // 150
      },
      FEE_RATES,
    );
    expect(result.lines.map((line) => line.code)).toEqual([
      'LATE_RETURN',
      'EXCESS_MILEAGE',
      'CLEANING',
      'FUEL_SHORTFALL',
    ]);
    expect(result.totalGhs).toBe(560);
  });

  it('rejects impossible return readings', () => {
    expect(() => calculateExtraFees({ ...CLEAN_RETURN, kmDriven: -1 }, FEE_RATES)).toThrow();
    expect(() => calculateExtraFees({ ...CLEAN_RETURN, rentalDays: 0 }, FEE_RATES)).toThrow();
    expect(() =>
      calculateExtraFees({ ...CLEAN_RETURN, fuelShortfallLitres: -1 }, FEE_RATES),
    ).toThrow();
  });
});

describe('settleDeposit — PRD §6.10', () => {
  it('refunds the deposit net of extra charges', () => {
    expect(settleDeposit(500, 200)).toEqual({ refundGhs: 300, stillOwedGhs: 0 });
  });

  it('refunds the whole deposit when nothing is owed', () => {
    expect(settleDeposit(500, 0)).toEqual({ refundGhs: 500, stillOwedGhs: 0 });
  });

  it('reports a shortfall when charges exceed the deposit', () => {
    expect(settleDeposit(500, 700)).toEqual({ refundGhs: 0, stillOwedGhs: 200 });
  });

  it('rejects negative inputs', () => {
    expect(() => settleDeposit(-1, 0)).toThrow();
    expect(() => settleDeposit(500, -1)).toThrow();
  });
});
