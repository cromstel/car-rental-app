import { describe, expect, it } from 'vitest';
import {
  applyPaymentToStreak,
  calculateInvoiceDueDate,
  countConsecutiveOverdue,
  escalateOverdue,
  isInvoiceOverdue,
  wasPaidOnTime,
  CREDIT_REVIEW_STREAK_THRESHOLD,
} from '@/lib/payments/invoice';
import { toUtcDateKey } from '@/lib/holidays/ghana';

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const at = (iso: string) => new Date(iso);

describe('calculateInvoiceDueDate — PRD §6.6 "5 working days"', () => {
  it('skips the weekend', () => {
    // Issued Mon 7 Sep 2026 → Tue/Wed/Thu/Fri (4), skip Sat+Sun, Mon 14th.
    expect(toUtcDateKey(calculateInvoiceDueDate(utc('2026-09-07')))).toBe('2026-09-14');
  });

  it('skips Ghanaian public holidays too, not just weekends', () => {
    // Issued Wed 23 Dec 2026. Christmas (Fri 25th) and Boxing Day (Sat 26th)
    // are public holidays, so a flat +5 calendar days would say the 28th.
    expect(toUtcDateKey(calculateInvoiceDueDate(utc('2026-12-23')))).toBe('2026-12-31');
  });

  it('honours a non-default terms length', () => {
    expect(toUtcDateKey(calculateInvoiceDueDate(utc('2026-09-07'), 1))).toBe('2026-09-08');
  });
});

describe('isInvoiceOverdue', () => {
  const invoice = { status: 'ISSUED', dueDate: utc('2026-09-14') };

  it('is not overdue before the due date', () => {
    expect(isInvoiceOverdue(invoice, at('2026-09-13T09:00:00Z'))).toBe(false);
  });

  it('is not overdue ON the due date — the customer has the whole day', () => {
    expect(isInvoiceOverdue(invoice, at('2026-09-14T23:59:59Z'))).toBe(false);
  });

  it('is overdue the moment the due date has passed', () => {
    expect(isInvoiceOverdue(invoice, at('2026-09-15T00:00:01Z'))).toBe(true);
  });

  it('is never overdue once paid', () => {
    const paid = { status: 'PAID', dueDate: utc('2026-01-01') };
    expect(isInvoiceOverdue(paid, at('2026-09-15T00:00:00Z'))).toBe(false);
  });
});

describe('wasPaidOnTime', () => {
  it('counts a payment late on the due date as on time', () => {
    expect(wasPaidOnTime(utc('2026-09-14'), at('2026-09-14T22:00:00Z'))).toBe(true);
  });

  it('counts a payment the next morning as late', () => {
    expect(wasPaidOnTime(utc('2026-09-14'), at('2026-09-15T08:00:00Z'))).toBe(false);
  });
});

describe('applyPaymentToStreak — PRD §6.6', () => {
  it('increments on an on-time payment', () => {
    expect(applyPaymentToStreak(0, true)).toEqual({
      onTimePaymentStreak: 1,
      flaggedForCreditReview: false,
    });
  });

  it('flags for review on reaching the threshold — without raising the limit', () => {
    // The flag is the whole point: PRD §6.6 says auto-FLAG, not
    // auto-increase. Raising a credit limit stays a human decision.
    const result = applyPaymentToStreak(CREDIT_REVIEW_STREAK_THRESHOLD - 1, true);
    expect(result.onTimePaymentStreak).toBe(CREDIT_REVIEW_STREAK_THRESHOLD);
    expect(result.flaggedForCreditReview).toBe(true);
  });

  it('does not re-flag on every subsequent on-time payment', () => {
    // Otherwise staff would be re-prompted to review the same account at 4,
    // 5, 6… and would learn to ignore the flag entirely.
    expect(applyPaymentToStreak(3, true).flaggedForCreditReview).toBe(false);
    expect(applyPaymentToStreak(9, true).flaggedForCreditReview).toBe(false);
  });

  it('resets the streak to zero on a late payment', () => {
    expect(applyPaymentToStreak(5, false)).toEqual({
      onTimePaymentStreak: 0,
      flaggedForCreditReview: false,
    });
  });

  it('rejects a nonsensical starting streak', () => {
    expect(() => applyPaymentToStreak(-1, true)).toThrow();
    expect(() => applyPaymentToStreak(1.5, true)).toThrow();
  });
});

describe('escalateOverdue — PRD §6.6', () => {
  it('does nothing when nothing is overdue', () => {
    const result = escalateOverdue(0, 0);
    expect(result.creditLimitFrozen).toBe(false);
    expect(result.invoiceSuspended).toBe(false);
  });

  it('freezes the credit limit on a single overdue invoice, without suspending', () => {
    const result = escalateOverdue(1, 1);
    expect(result.creditLimitFrozen).toBe(true);
    expect(result.invoiceSuspended).toBe(false);
  });

  it('suspends invoice billing on two consecutive overdue invoices', () => {
    const result = escalateOverdue(2, 2);
    expect(result.creditLimitFrozen).toBe(true);
    expect(result.invoiceSuspended).toBe(true);
  });

  it('does NOT suspend when two overdue invoices are not consecutive', () => {
    // late → on time → late is two overdue invoices but only one
    // consecutively; PRD §6.6 says "2 consecutive". Getting this wrong
    // would suspend a company that is mostly paying.
    const result = escalateOverdue(2, 1);
    expect(result.creditLimitFrozen).toBe(true);
    expect(result.invoiceSuspended).toBe(false);
  });

  it('rejects impossible counts', () => {
    expect(() => escalateOverdue(-1, 0)).toThrow();
    expect(() => escalateOverdue(1, 2)).toThrow();
  });
});

describe('countConsecutiveOverdue', () => {
  const NOW = at('2026-10-01T00:00:00Z');
  const overdue = (due: string) => ({ status: 'ISSUED', dueDate: utc(due) });
  const paid = (due: string) => ({ status: 'PAID', dueDate: utc(due) });

  it('counts an unbroken run from the most recent invoice', () => {
    expect(
      countConsecutiveOverdue(
        [overdue('2026-09-20'), overdue('2026-09-10'), paid('2026-09-01')],
        NOW,
      ),
    ).toBe(2);
  });

  it('stops at the first invoice that was paid', () => {
    expect(
      countConsecutiveOverdue(
        [overdue('2026-09-20'), paid('2026-09-10'), overdue('2026-09-01')],
        NOW,
      ),
    ).toBe(1);
  });

  it('returns zero when the most recent invoice is settled', () => {
    expect(countConsecutiveOverdue([paid('2026-09-20'), overdue('2026-09-10')], NOW)).toBe(0);
  });

  it('handles an empty history', () => {
    expect(countConsecutiveOverdue([], NOW)).toBe(0);
  });
});
