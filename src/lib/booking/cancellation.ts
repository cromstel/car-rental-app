/**
 * Cancellation, no-shows and refunds — PRD §6.7.
 *
 * Pure / framework-free (no Prisma import) so the rules that decide how
 * much of a customer's money comes back are unit-tested rather than
 * hand-reviewed — `AGENT.md` §5 requires a real test for anything touching
 * money. The API routes read and write rows; this module decides.
 *
 * The rules, and the sharp edges in each:
 *
 *  - **Free 24+ hours before pickup, 5% fee under 24 hours.** The boundary
 *    is measured against the *scheduled pickup time*, not the booking date,
 *    and exactly-24-hours-out is FREE. Someone cancelling on the stroke of
 *    the deadline should not be charged.
 *  - **The 5% is charged on the rental charge, never on the deposit.** A
 *    security deposit is the customer's own money held against damage; it
 *    was never CIT's revenue, so it comes back whole. See
 *    `calculateCancellationSettlement` for why this is a deliberate reading
 *    of "remaining 95% refunded" and not an oversight.
 *  - **A no-show is a late cancellation, not a separate penalty.** Same 5%
 *    tier (PRD §6.7), but logged with a different `reason` so the repeat
 *    no-show pattern is visible in the data.
 *  - **Repeat no-shows are surfaced, never auto-blacklisted.** PRD §6.7 is
 *    explicit about this, and it is a rule that is easy to "improve" into
 *    an automatic ban.
 *  - **CIT-initiated cancellations are always free**, whatever the timing —
 *    charging a customer 5% because CIT's vehicle broke down would be
 *    indefensible.
 */

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** PRD §6.7: cancellations 24+ hours before pickup are free. */
export const FREE_CANCELLATION_WINDOW_HOURS = 24;

/** PRD §6.7: 5% fee for a late cancellation or a no-show. */
export const LATE_CANCELLATION_FEE_PCT = 5;

/**
 * PRD §6.7: a booking becomes a no-show 2 hours past the scheduled pickup
 * with no arrival and no contact.
 *
 * Flagged per `AGENT.md` §7: the PRD marks the 2-hour window and the
 * 2-in-6-months repeat threshold as *recommended defaults to confirm with
 * operations before go-live*. They are constants here rather than literals
 * scattered through the code precisely so that confirmation is a one-line
 * change.
 */
export const NO_SHOW_GRACE_HOURS = 2;

/** PRD §6.7: 2+ no-shows in a rolling 6-month window surfaces the account. */
export const REPEAT_NO_SHOW_THRESHOLD = 2;
export const REPEAT_NO_SHOW_WINDOW_MONTHS = 6;

const MS_PER_HOUR = 60 * 60 * 1000;

/** Matches `CancellationRecord.policyTier` in the schema. */
export type CancellationTier = 'FREE_24H' | 'FEE_5PCT';

/** Matches `CancellationRecord.reason` in the schema. */
export type CancellationReason =
  'CUSTOMER_REQUEST' | 'LATE_CANCELLATION' | 'NO_SHOW' | 'CIT_UNAVAILABLE';

export type CancellationInitiator = 'CUSTOMER' | 'CIT' | 'SYSTEM';

/**
 * Booking statuses a cancellation can act on. An ACTIVE booking has
 * already been handed over — ending that early is a *return* (PRD §6.10),
 * with its own inspection and extra-fee path, and routing it through the
 * cancellation flow would refund a customer who has been driving the car.
 */
export const CANCELLABLE_BOOKING_STATUSES = ['PENDING', 'CONFIRMED'] as const;

export const isCancellableStatus = (status: string): boolean =>
  (CANCELLABLE_BOOKING_STATUSES as readonly string[]).includes(status);

/**
 * Which fee tier applies. The window is measured to the scheduled pickup;
 * cancelling *after* pickup time has passed is still `FEE_5PCT` (it is a
 * late cancellation, not a free one) — the no-show path below is what
 * distinguishes "cancelled late" from "never turned up".
 */
export const resolveCancellationTier = (
  scheduledPickupAt: Date,
  cancelledAt: Date,
  initiatedBy: CancellationInitiator = 'CUSTOMER',
): CancellationTier => {
  if (Number.isNaN(scheduledPickupAt.getTime()) || Number.isNaN(cancelledAt.getTime())) {
    throw new Error('scheduledPickupAt and cancelledAt must be valid dates');
  }
  // PRD §6.7 row 3: "Cancelled by CIT — full refund." Timing is irrelevant.
  if (initiatedBy === 'CIT') return 'FREE_24H';

  const hoursBeforePickup = (scheduledPickupAt.getTime() - cancelledAt.getTime()) / MS_PER_HOUR;
  return hoursBeforePickup >= FREE_CANCELLATION_WINDOW_HOURS ? 'FREE_24H' : 'FEE_5PCT';
};

/** Pick the `CancellationRecord.reason` that matches what actually happened. */
export const resolveCancellationReason = (
  tier: CancellationTier,
  initiatedBy: CancellationInitiator,
  noShow = false,
): CancellationReason => {
  if (noShow) return 'NO_SHOW';
  if (initiatedBy === 'CIT') return 'CIT_UNAVAILABLE';
  return tier === 'FEE_5PCT' ? 'LATE_CANCELLATION' : 'CUSTOMER_REQUEST';
};

export type CancellationSettlementArgs = {
  /** The booking's rental charge — `Booking.totalGhs`, deposit excluded. */
  rentalChargeGhs: number;
  /** `Booking.depositGhs`. Always refunded in full on a cancellation. */
  depositGhs: number;
  /** What the customer has actually paid so far (sum of PAID payments). */
  amountPaidGhs: number;
  tier: CancellationTier;
};

export type CancellationSettlement = {
  /** The 5% fee, or 0 on the free tier. */
  feeGhs: number;
  /** Cash actually going back to the customer. */
  refundGhs: number;
  /**
   * Fee the customer still owes because they had not paid enough to cover
   * it — the normal case for a corporate invoice booking, where nothing is
   * collected up front. Becomes an invoice adjustment, not a refund.
   */
  outstandingFeeGhs: number;
  /** Deposit component of the refund, surfaced for the receipt breakdown. */
  depositRefundGhs: number;
};

/**
 * Work out the money on a cancellation.
 *
 * **Why the fee base is the rental charge and not "everything paid".**
 * PRD §6.7 says "5% cancellation fee applied; remaining 95% refunded",
 * which read literally would take 5% of the security deposit too. A
 * deposit is not a payment for the rental — it is the customer's money
 * held against damage that, on a cancellation, never had the chance to
 * happen. Charging a slice of it would mean a customer who cancels a
 * GHS 500 booking with a GHS 2,000 deposit pays GHS 125 instead of
 * GHS 25. The fee is therefore 5% of `Booking.totalGhs` and the deposit
 * returns whole. Flagged per `AGENT.md` §7 — worth one line of
 * confirmation from CIT, but the alternative is not defensible to a
 * customer.
 */
export const calculateCancellationSettlement = ({
  rentalChargeGhs,
  depositGhs,
  amountPaidGhs,
  tier,
}: CancellationSettlementArgs): CancellationSettlement => {
  if (rentalChargeGhs < 0 || depositGhs < 0 || amountPaidGhs < 0) {
    throw new Error('cancellation amounts must not be negative');
  }

  const feeGhs =
    tier === 'FEE_5PCT' ? round2((rentalChargeGhs * LATE_CANCELLATION_FEE_PCT) / 100) : 0;

  // Everything the customer paid comes back except the fee. If they have
  // paid less than the fee (corporate invoice bookings pay nothing up
  // front), the shortfall is owed rather than refunded — it must never
  // turn into a negative refund.
  const refundGhs = round2(Math.max(0, amountPaidGhs - feeGhs));
  const outstandingFeeGhs = round2(Math.max(0, feeGhs - amountPaidGhs));

  return {
    feeGhs,
    refundGhs,
    outstandingFeeGhs,
    // The deposit is only refundable to the extent it was actually taken.
    depositRefundGhs: round2(Math.min(depositGhs, amountPaidGhs)),
  };
};

/**
 * Where a refund goes — PRD §6.7. Routing is decided by how the customer
 * paid, not by what is convenient: a cash payment cannot be reversed
 * through Paystack, and a corporate invoice has no card to send money back
 * to.
 */
export type RefundRoute = 'PAYSTACK_REVERSAL' | 'CASH_AT_BRANCH' | 'INVOICE_CREDIT' | 'NONE';

export const resolveRefundRoute = (
  paymentMethod: string | null | undefined,
  refundGhs: number,
): RefundRoute => {
  // A corporate cancellation still needs an invoice adjustment even when
  // no cash moves, so INVOICE is decided before the zero-refund shortcut.
  if (paymentMethod === 'INVOICE') return 'INVOICE_CREDIT';
  if (refundGhs <= 0) return 'NONE';

  switch (paymentMethod) {
    case 'CARD':
    case 'MOMO':
      return 'PAYSTACK_REVERSAL';
    case 'CASH':
      return 'CASH_AT_BRANCH';
    default:
      return 'NONE';
  }
};

/** Human-readable instruction for the staff/customer confirmation screen. */
export const describeRefundRoute = (route: RefundRoute): string => {
  switch (route) {
    case 'PAYSTACK_REVERSAL':
      return 'Refunded to the original card or mobile money wallet via Paystack.';
    case 'CASH_AT_BRANCH':
      return 'Refundable in cash at the pickup branch — bring photo ID.';
    case 'INVOICE_CREDIT':
      return 'Applied as a credit or adjustment against the corporate invoice.';
    default:
      return 'No refund is due on this cancellation.';
  }
};

// ---------------------------------------------------------------------------
// No-shows — PRD §6.7
// ---------------------------------------------------------------------------

/** The instant the 2-hour grace window closes. */
export const noShowGraceExpiresAt = (scheduledPickupAt: Date): Date =>
  new Date(scheduledPickupAt.getTime() + NO_SHOW_GRACE_HOURS * MS_PER_HOUR);

export type NoShowCandidate = {
  status: string;
  startDate: Date;
  /**
   * When the customer contacted the branch, if they did. PRD §6.7 makes
   * this half of the test — "has not arrived, **and has not contacted the
   * branch**" — so a customer who rings ahead to say they are stuck in
   * Accra traffic is late, not a no-show.
   */
  customerContactedAt?: Date | null;
};

export type NoShowEvaluation = {
  isNoShow: boolean;
  graceExpiresAt: Date;
  /** Why not, when `isNoShow` is false — so the UI can explain the state. */
  reason: 'NO_SHOW' | 'WITHIN_GRACE_WINDOW' | 'CUSTOMER_MADE_CONTACT' | 'NOT_AWAITING_PICKUP';
};

/**
 * Should this booking be marked NO_SHOW?
 *
 * Only bookings still awaiting pickup qualify. An ACTIVE booking means the
 * customer arrived and drove away; a CANCELLED one is already resolved.
 * Marking either as a no-show would both charge the wrong person and, via
 * the auto-release below, free a vehicle that is out on the road.
 */
export const evaluateNoShow = (
  booking: NoShowCandidate,
  now: Date = new Date(),
): NoShowEvaluation => {
  const graceExpiresAt = noShowGraceExpiresAt(booking.startDate);

  if (!isCancellableStatus(booking.status)) {
    return { isNoShow: false, graceExpiresAt, reason: 'NOT_AWAITING_PICKUP' };
  }
  if (booking.customerContactedAt) {
    return { isNoShow: false, graceExpiresAt, reason: 'CUSTOMER_MADE_CONTACT' };
  }
  if (now <= graceExpiresAt) {
    return { isNoShow: false, graceExpiresAt, reason: 'WITHIN_GRACE_WINDOW' };
  }
  return { isNoShow: true, graceExpiresAt, reason: 'NO_SHOW' };
};

/** Narrow a batch of awaiting-pickup bookings to those now past grace. */
export const selectNoShowBookings = <T extends NoShowCandidate>(
  bookings: T[],
  now: Date = new Date(),
): T[] => bookings.filter((booking) => evaluateNoShow(booking, now).isNoShow);

/**
 * Start of the rolling repeat-no-show window. Calendar months, not a flat
 * 180 days, so "6 months" means what a person means by it.
 */
export const repeatNoShowWindowStart = (
  now: Date = new Date(),
  months: number = REPEAT_NO_SHOW_WINDOW_MONTHS,
): Date => {
  const start = new Date(now.getTime());
  start.setUTCMonth(start.getUTCMonth() - months);
  return start;
};

export type NoShowHistoryEntry = {
  reason: string;
  createdAt: Date;
};

export const countNoShowsInWindow = (
  history: NoShowHistoryEntry[],
  now: Date = new Date(),
  months: number = REPEAT_NO_SHOW_WINDOW_MONTHS,
): number => {
  const windowStart = repeatNoShowWindowStart(now, months);
  return history.filter((entry) => entry.reason === 'NO_SHOW' && entry.createdAt >= windowStart)
    .length;
};

export type RepeatNoShowReview = {
  noShowCount: number;
  /** Surface the account for staff review before their next booking. */
  flaggedForReview: boolean;
  /**
   * Always false. Present so that anyone reading a call site can see the
   * decision rather than assume it: PRD §6.7 says repeat no-shows are
   * surfaced for review and explicitly do **not** auto-blacklist. The
   * blacklist stays a human decision on `Customer.blacklisted`.
   */
  autoBlacklist: false;
  message: string;
};

/**
 * Evaluate a customer's no-show history — PRD §6.7's "flag for staff
 * review, no auto-blacklist".
 *
 * The flag is computed from the record history on each read rather than
 * stored as a column, because the window is *rolling*: a stored boolean set
 * in March is silently wrong in October when the old no-shows have aged
 * out, and nobody would ever notice.
 */
export const reviewRepeatNoShows = (
  history: NoShowHistoryEntry[],
  now: Date = new Date(),
): RepeatNoShowReview => {
  const noShowCount = countNoShowsInWindow(history, now);
  const flaggedForReview = noShowCount >= REPEAT_NO_SHOW_THRESHOLD;

  return {
    noShowCount,
    flaggedForReview,
    autoBlacklist: false,
    message: flaggedForReview
      ? `${noShowCount} no-shows in the last ${REPEAT_NO_SHOW_WINDOW_MONTHS} months — review this account before approving the booking. This is a prompt to check, not a block.`
      : `${noShowCount} no-show(s) in the last ${REPEAT_NO_SHOW_WINDOW_MONTHS} months.`,
  };
};
