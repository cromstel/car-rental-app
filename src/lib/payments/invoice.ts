import { addWorkingDays } from '@/lib/holidays/ghana';

/**
 * Corporate invoicing lifecycle — PRD §6.6.
 *
 * Pure / framework-free (no Prisma import) so the rules that move money and
 * freeze accounts are unit-tested rather than hand-reviewed, per `AGENT.md`
 * §5. The API routes read and write rows; this decides what should happen.
 *
 * Every rule here is one CIT explicitly asked for, and each has a sharp
 * edge worth stating once:
 *
 *  - Terms are **5 working days**, not 5 calendar days. An invoice issued
 *    on the Friday before Christmas is not due on the 27th.
 *  - The on-time streak **flags** an account for a credit-limit review at
 *    3; it never raises the limit by itself (IMPLEMENT.md §11 — that step
 *    is deliberately manual).
 *  - One overdue invoice *freezes* the limit; two *consecutive* overdue
 *    invoices suspend invoice billing entirely until a Finance/Billing
 *    Admin clears it. "Consecutive" matters: a company that pays late,
 *    then on time, then late again is not suspended.
 */

export const DEFAULT_PAYMENT_TERMS_WORKING_DAYS = 5;

/** Streak at which an account is flagged as eligible for a higher limit. */
export const CREDIT_REVIEW_STREAK_THRESHOLD = 3;

/**
 * Invoice due date — PRD §6.6's "5 working days from invoice date".
 * Weekends and Ghanaian public holidays are excluded (see
 * lib/holidays/ghana.ts, which is where that calendar is tested).
 */
export const calculateInvoiceDueDate = (
  issuedAt: Date,
  termsWorkingDays: number = DEFAULT_PAYMENT_TERMS_WORKING_DAYS,
): Date => addWorkingDays(issuedAt, termsWorkingDays);

/** The last instant of the invoice's due date, in UTC (Ghana is GMT+0). */
const endOfUtcDay = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999));

/**
 * An invoice is overdue once the due date has passed and it is still
 * unpaid. The customer gets the whole of the due date — an invoice due
 * today is not overdue until tomorrow.
 */
export const isInvoiceOverdue = (
  invoice: { status: string; dueDate: Date },
  now: Date = new Date(),
): boolean => {
  if (invoice.status === 'PAID') return false;
  return now > endOfUtcDay(invoice.dueDate);
};

/** Was this payment on time relative to the invoice's due date? */
export const wasPaidOnTime = (dueDate: Date, paidAt: Date): boolean =>
  paidAt <= endOfUtcDay(dueDate);

export type StreakOutcome = {
  onTimePaymentStreak: number;
  /** True when the account has just reached the review threshold. The limit
   * is NOT raised here — a Finance/Billing Admin decides (IMPLEMENT.md §11). */
  flaggedForCreditReview: boolean;
};

/**
 * Update the on-time payment streak — PRD §6.6: "+1 per on-time invoice
 * payment; auto-flag the account (not auto-increase) as eligible for a
 * higher limit at streak = 3."
 *
 * A late payment resets the streak to zero. The flag fires only on the
 * transition *to* the threshold, so an account paying on time five times
 * running isn't re-flagged for review at 4 and 5 — staff would learn to
 * ignore it.
 */
export const applyPaymentToStreak = (currentStreak: number, paidOnTime: boolean): StreakOutcome => {
  if (!Number.isInteger(currentStreak) || currentStreak < 0) {
    throw new Error('currentStreak must be a non-negative integer');
  }
  if (!paidOnTime) return { onTimePaymentStreak: 0, flaggedForCreditReview: false };

  const onTimePaymentStreak = currentStreak + 1;
  return {
    onTimePaymentStreak,
    flaggedForCreditReview: onTimePaymentStreak === CREDIT_REVIEW_STREAK_THRESHOLD,
  };
};

export type OverdueEscalation = {
  /** The limit is frozen — no increases while anything is overdue. */
  creditLimitFrozen: boolean;
  /** Invoice billing is blocked until an admin clears it. */
  invoiceSuspended: boolean;
  reason: string;
};

/**
 * Overdue escalation — PRD §6.6. One overdue invoice freezes the credit
 * limit; two CONSECUTIVE overdue invoices suspend invoice billing until a
 * Finance/Billing Admin clears the suspension.
 *
 * Suspension is deliberately never lifted automatically here, even when the
 * overdue invoices are later paid: PRD §6.6 says an admin clears it, and
 * silently un-suspending on payment would remove the human review CIT asked
 * for. `escalateOverdue` therefore only ever reports what should be turned
 * ON — clearing is an explicit admin action.
 */
export const escalateOverdue = (
  overdueCount: number,
  consecutiveOverdueCount: number,
): OverdueEscalation => {
  if (overdueCount < 0 || consecutiveOverdueCount < 0) {
    throw new Error('overdue counts must not be negative');
  }
  if (consecutiveOverdueCount > overdueCount) {
    throw new Error('consecutiveOverdueCount cannot exceed overdueCount');
  }

  if (consecutiveOverdueCount >= 2) {
    return {
      creditLimitFrozen: true,
      invoiceSuspended: true,
      reason: `${consecutiveOverdueCount} consecutive overdue invoices — invoice billing suspended pending Finance/Billing Admin review`,
    };
  }
  if (overdueCount >= 1) {
    return {
      creditLimitFrozen: true,
      invoiceSuspended: false,
      reason: 'An overdue invoice is outstanding — credit limit frozen until it is settled',
    };
  }
  return { creditLimitFrozen: false, invoiceSuspended: false, reason: 'No overdue invoices' };
};

/**
 * How many consecutive invoices, counting back from the most recent, were
 * overdue. Input must be ordered newest-first. Used to drive
 * `escalateOverdue` — the "consecutive" half of the rule is the part that
 * is easy to get wrong by just counting overdue invoices.
 */
export const countConsecutiveOverdue = (
  invoicesNewestFirst: { status: string; dueDate: Date }[],
  now: Date = new Date(),
): number => {
  let count = 0;
  invoicesNewestFirst.every((invoice) => {
    if (isInvoiceOverdue(invoice, now)) {
      count += 1;
      return true;
    }
    return false;
  });
  return count;
};
