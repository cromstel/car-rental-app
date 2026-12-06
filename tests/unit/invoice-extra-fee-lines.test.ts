import { describe, expect, it } from 'vitest';

import {
  buildExtraFeeInvoiceLines,
  invoiceLinesTotal,
  type ExtraFeeInvoiceSource,
} from '@/lib/payments/invoice-lines';
import { calculateExtraFees, settleDeposit } from '@/lib/pricing';

/**
 * The invoice lines for a return-time extra charge on a corporate account.
 *
 * The invariant these tests protect: the lines sum to EXACTLY the amount
 * that reaches the invoice. The invoice amount is `stillOwedGhs` — the
 * part of the extra charges the security deposit did not cover — so a
 * breakdown that summed to the gross charges would overstate what the
 * company owes by the amount of the deposit.
 */

const fee = (
  label: string,
  quantity: number,
  unitRateGhs: number,
  amountGhs: number,
): ExtraFeeInvoiceSource => ({ label, quantity, unitRateGhs, amountGhs });

describe('buildExtraFeeInvoiceLines', () => {
  it('produces no lines when the deposit covers every charge', () => {
    const lines = buildExtraFeeInvoiceLines([fee('Late return', 2, 50, 100)], 500);
    expect(lines).toHaveLength(0);
  });

  it('produces no lines when there are no charges at all', () => {
    const lines = buildExtraFeeInvoiceLines([], 500);
    expect(lines).toHaveLength(0);
  });

  it('bills the full charge when the deposit covers none of it', () => {
    const lines = buildExtraFeeInvoiceLines([fee('Cleaning', 1, 150, 150)], 0);

    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      description: 'Cleaning',
      lineType: 'OTHER',
      quantity: 1,
      unitAmountGhs: 150,
      amountGhs: 150,
      countsTowardsTotal: true,
      position: 0,
    });
  });

  it('bills only the uncovered part of a charge the deposit partly covered', () => {
    // A GHS 100 charge against a GHS 60 deposit leaves GHS 40 to bill.
    const lines = buildExtraFeeInvoiceLines([fee('Late return', 2, 50, 100)], 60);

    expect(lines).toHaveLength(1);
    expect(lines[0].amountGhs).toBe(40);
    // Partly covered, so it is reported as ONE unit of the uncovered
    // amount — `quantity * unitAmountGhs` still equals `amountGhs`.
    expect(lines[0].quantity).toBe(1);
    expect(lines[0].unitAmountGhs).toBe(40);
    expect(lines[0].quantity * lines[0].unitAmountGhs).toBe(lines[0].amountGhs);
    expect(lines[0].description).toContain('60.00');
    expect(lines[0].description).toContain('security deposit');
  });

  it('applies the deposit to the charges in order', () => {
    // Deposit 150: it covers the whole first fee (100) and 50 of the second
    // (80), leaving 30 to bill.
    const lines = buildExtraFeeInvoiceLines(
      [fee('Late return', 1, 100, 100), fee('Cleaning', 1, 80, 80)],
      150,
    );

    expect(lines).toHaveLength(1);
    expect(lines[0].description).toContain('Cleaning');
    expect(lines[0].amountGhs).toBe(30);
  });

  it('keeps a fully covered charge out of the invoice entirely', () => {
    const lines = buildExtraFeeInvoiceLines(
      [fee('Late return', 1, 100, 100), fee('Cleaning', 1, 80, 80)],
      100,
    );

    expect(lines).toHaveLength(1);
    expect(lines[0].description).toBe('Cleaning');
    expect(lines[0].amountGhs).toBe(80);
  });

  it('sums to exactly what reaches the invoice', () => {
    const extraFees = calculateExtraFees(
      {
        rentalDays: 3,
        hoursLate: 5,
        kmDriven: 600,
        needsCleaning: true,
        fuelShortfallLitres: 10,
      },
      {
        lateReturnPerHourGhs: 50,
        excessMileagePerKmGhs: 1,
        includedKmPerDay: 100,
        cleaningFeeGhs: 150,
        fuelShortfallPerLitreGhs: 12,
        lateReturnGraceHours: 2,
      },
    );
    const depositGhs = 500;
    const settlement = settleDeposit(depositGhs, extraFees.totalGhs);

    const lines = buildExtraFeeInvoiceLines(extraFees.lines, depositGhs);

    expect(invoiceLinesTotal(lines)).toBe(settlement.stillOwedGhs);
  });

  it('sums to zero when the deposit covers everything', () => {
    const extraFees = calculateExtraFees(
      { rentalDays: 2, hoursLate: 0, kmDriven: 100, needsCleaning: false, fuelShortfallLitres: 0 },
      {
        lateReturnPerHourGhs: 50,
        excessMileagePerKmGhs: 1,
        includedKmPerDay: 100,
        cleaningFeeGhs: 150,
        fuelShortfallPerLitreGhs: 12,
        lateReturnGraceHours: 2,
      },
    );
    const settlement = settleDeposit(500, extraFees.totalGhs);
    const lines = buildExtraFeeInvoiceLines(extraFees.lines, 500);

    expect(settlement.stillOwedGhs).toBe(0);
    expect(invoiceLinesTotal(lines)).toBe(0);
  });

  it('assigns sequential positions so the breakdown reads in order', () => {
    const lines = buildExtraFeeInvoiceLines(
      [
        fee('Late return', 1, 100, 100),
        fee('Cleaning', 1, 80, 80),
        fee('Fuel shortfall', 1, 20, 20),
      ],
      0,
    );

    expect(lines.map((line) => line.position)).toEqual([0, 1, 2]);
  });
});
