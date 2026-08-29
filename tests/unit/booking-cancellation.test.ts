import { describe, expect, it } from 'vitest';
import {
  calculateCancellationSettlement,
  countNoShowsInWindow,
  describeRefundRoute,
  evaluateNoShow,
  isCancellableStatus,
  noShowGraceExpiresAt,
  resolveCancellationReason,
  resolveCancellationTier,
  resolveRefundRoute,
  reviewRepeatNoShows,
  selectNoShowBookings,
  FREE_CANCELLATION_WINDOW_HOURS,
  LATE_CANCELLATION_FEE_PCT,
  NO_SHOW_GRACE_HOURS,
  REPEAT_NO_SHOW_THRESHOLD,
} from '@/lib/booking/cancellation';

const at = (iso: string) => new Date(iso);
const PICKUP = at('2026-09-10T10:00:00Z');
const hoursBefore = (h: number) => new Date(PICKUP.getTime() - h * 60 * 60 * 1000);
const hoursAfter = (h: number) => new Date(PICKUP.getTime() + h * 60 * 60 * 1000);

describe('resolveCancellationTier — PRD §6.7 fee tiers', () => {
  it('is free well outside the window', () => {
    expect(resolveCancellationTier(PICKUP, hoursBefore(72))).toBe('FREE_24H');
  });

  it('is free at EXACTLY 24 hours before pickup', () => {
    // The boundary belongs to the customer. "24+ hours before pickup" in
    // the PRD includes 24 itself; charging someone who cancelled on the
    // stroke of the deadline is the kind of thing that generates a
    // complaint the system cannot defend.
    expect(resolveCancellationTier(PICKUP, hoursBefore(FREE_CANCELLATION_WINDOW_HOURS))).toBe(
      'FREE_24H',
    );
  });

  it('charges a minute inside the window', () => {
    expect(resolveCancellationTier(PICKUP, hoursBefore(23.99))).toBe('FEE_5PCT');
  });

  it('charges when the pickup time has already passed', () => {
    expect(resolveCancellationTier(PICKUP, hoursAfter(1))).toBe('FEE_5PCT');
  });

  it('is free at any time when CIT cancels', () => {
    // PRD §6.7 row 3. A customer must never pay a fee because CIT's
    // vehicle became unavailable.
    expect(resolveCancellationTier(PICKUP, hoursAfter(5), 'CIT')).toBe('FREE_24H');
    expect(resolveCancellationTier(PICKUP, hoursBefore(1), 'CIT')).toBe('FREE_24H');
  });

  it('rejects invalid dates rather than silently choosing a tier', () => {
    expect(() => resolveCancellationTier(new Date('nope'), PICKUP)).toThrow();
  });
});

describe('resolveCancellationReason', () => {
  it('records a no-show distinctly from a late cancellation', () => {
    // Both carry the same 5% fee, but the repeat-no-show review depends on
    // being able to tell them apart in the record history.
    expect(resolveCancellationReason('FEE_5PCT', 'SYSTEM', true)).toBe('NO_SHOW');
    expect(resolveCancellationReason('FEE_5PCT', 'CUSTOMER', false)).toBe('LATE_CANCELLATION');
  });

  it('records CIT-initiated cancellations as such', () => {
    expect(resolveCancellationReason('FREE_24H', 'CIT')).toBe('CIT_UNAVAILABLE');
  });

  it('records a timely customer cancellation as a plain request', () => {
    expect(resolveCancellationReason('FREE_24H', 'CUSTOMER')).toBe('CUSTOMER_REQUEST');
  });
});

describe('calculateCancellationSettlement — PRD §6.7 refund maths', () => {
  it('refunds everything on the free tier', () => {
    const result = calculateCancellationSettlement({
      rentalChargeGhs: 1200,
      depositGhs: 500,
      amountPaidGhs: 1700,
      tier: 'FREE_24H',
    });
    expect(result.feeGhs).toBe(0);
    expect(result.refundGhs).toBe(1700);
    expect(result.outstandingFeeGhs).toBe(0);
  });

  it('charges 5% of the rental charge only — never of the deposit', () => {
    // The load-bearing test for this module. 5% of the 1200 rental charge
    // is 60. Taking 5% of the 1700 total paid would be 85, i.e. clawing
    // GHS 25 out of a security deposit the customer never had the chance
    // to damage anything with.
    const result = calculateCancellationSettlement({
      rentalChargeGhs: 1200,
      depositGhs: 500,
      amountPaidGhs: 1700,
      tier: 'FEE_5PCT',
    });
    expect(result.feeGhs).toBe(60);
    expect(result.refundGhs).toBe(1640);
    expect(result.depositRefundGhs).toBe(500);
  });

  it('never returns a negative refund when nothing was paid up front', () => {
    // The corporate invoice case: no money collected at booking, so the
    // 5% becomes an amount owed rather than a refund. A naive
    // paid − fee would hand back GHS −60.
    const result = calculateCancellationSettlement({
      rentalChargeGhs: 2000,
      depositGhs: 0,
      amountPaidGhs: 0,
      tier: 'FEE_5PCT',
    });
    expect(result.refundGhs).toBe(0);
    expect(result.outstandingFeeGhs).toBe(100);
  });

  it('splits a part payment between fee and refund correctly', () => {
    const result = calculateCancellationSettlement({
      rentalChargeGhs: 1000,
      depositGhs: 300,
      amountPaidGhs: 30,
      tier: 'FEE_5PCT',
    });
    expect(result.feeGhs).toBe(50);
    expect(result.refundGhs).toBe(0);
    expect(result.outstandingFeeGhs).toBe(20);
  });

  it('rounds the fee to pesewas', () => {
    // 5% of 333.33 is 16.6665 — must not reach an invoice as 16.6665.
    const result = calculateCancellationSettlement({
      rentalChargeGhs: 333.33,
      depositGhs: 0,
      amountPaidGhs: 333.33,
      tier: 'FEE_5PCT',
    });
    expect(result.feeGhs).toBe(16.67);
    expect(result.refundGhs).toBe(316.66);
  });

  it('keeps fee + refund equal to what was paid, for any paid amount', () => {
    // Invariant: CIT never keeps more than the fee, and the customer never
    // gets back more than they handed over.
    for (let paid = 0; paid <= 2000; paid += 137) {
      const result = calculateCancellationSettlement({
        rentalChargeGhs: 1000,
        depositGhs: 500,
        amountPaidGhs: paid,
        tier: 'FEE_5PCT',
      });
      const feeCollected = result.feeGhs - result.outstandingFeeGhs;
      expect(Math.round((result.refundGhs + feeCollected) * 100) / 100).toBe(paid);
    }
  });

  it('uses the configured percentage rather than a hard-coded 5', () => {
    const result = calculateCancellationSettlement({
      rentalChargeGhs: 1000,
      depositGhs: 0,
      amountPaidGhs: 1000,
      tier: 'FEE_5PCT',
    });
    expect(result.feeGhs).toBe((1000 * LATE_CANCELLATION_FEE_PCT) / 100);
  });

  it('rejects negative inputs', () => {
    expect(() =>
      calculateCancellationSettlement({
        rentalChargeGhs: -1,
        depositGhs: 0,
        amountPaidGhs: 0,
        tier: 'FREE_24H',
      }),
    ).toThrow();
  });
});

describe('resolveRefundRoute — PRD §6.7', () => {
  it('reverses card and mobile money through Paystack', () => {
    expect(resolveRefundRoute('CARD', 500)).toBe('PAYSTACK_REVERSAL');
    expect(resolveRefundRoute('MOMO', 500)).toBe('PAYSTACK_REVERSAL');
  });

  it('sends cash refunds to the branch, not to Paystack', () => {
    // Paystack has no record of a cash payment; attempting a reversal
    // would fail, and worse, could look successful in the UI.
    expect(resolveRefundRoute('CASH', 500)).toBe('CASH_AT_BRANCH');
  });

  it('credits the invoice for corporate bookings even when no cash moves', () => {
    expect(resolveRefundRoute('INVOICE', 0)).toBe('INVOICE_CREDIT');
  });

  it('routes nowhere when nothing is owed back', () => {
    expect(resolveRefundRoute('CARD', 0)).toBe('NONE');
    expect(resolveRefundRoute(null, 100)).toBe('NONE');
  });

  it('describes every route in customer-facing language', () => {
    (['PAYSTACK_REVERSAL', 'CASH_AT_BRANCH', 'INVOICE_CREDIT', 'NONE'] as const).forEach(
      (route) => {
        expect(describeRefundRoute(route).length).toBeGreaterThan(10);
      },
    );
  });
});

describe('isCancellableStatus', () => {
  it('allows cancelling a booking still awaiting pickup', () => {
    expect(isCancellableStatus('PENDING')).toBe(true);
    expect(isCancellableStatus('CONFIRMED')).toBe(true);
  });

  it('refuses a booking that has already been handed over or resolved', () => {
    // An ACTIVE booking is a vehicle on the road. Cancelling it would
    // refund a customer mid-rental and release a car that isn't back.
    ['ACTIVE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].forEach((status) => {
      expect(isCancellableStatus(status)).toBe(false);
    });
  });
});

describe('evaluateNoShow — PRD §6.7 2-hour grace window', () => {
  const booking = { status: 'CONFIRMED', startDate: PICKUP };

  it('closes the grace window exactly 2 hours after pickup', () => {
    expect(noShowGraceExpiresAt(PICKUP).toISOString()).toBe(
      hoursAfter(NO_SHOW_GRACE_HOURS).toISOString(),
    );
  });

  it('is not a no-show while the customer is merely late', () => {
    const result = evaluateNoShow(booking, hoursAfter(1.5));
    expect(result.isNoShow).toBe(false);
    expect(result.reason).toBe('WITHIN_GRACE_WINDOW');
  });

  it('is not a no-show at exactly 2 hours — the customer gets the full window', () => {
    expect(evaluateNoShow(booking, hoursAfter(NO_SHOW_GRACE_HOURS)).isNoShow).toBe(false);
  });

  it('is a no-show once the window has lapsed', () => {
    const result = evaluateNoShow(booking, hoursAfter(2.5));
    expect(result.isNoShow).toBe(true);
    expect(result.reason).toBe('NO_SHOW');
  });

  it('is never a no-show if the customer contacted the branch', () => {
    // PRD §6.7 makes contact half of the test. A customer who phones to
    // say they are stuck in traffic is late, not a no-show, however long
    // they then take.
    const result = evaluateNoShow(
      { ...booking, customerContactedAt: hoursAfter(0.5) },
      hoursAfter(9),
    );
    expect(result.isNoShow).toBe(false);
    expect(result.reason).toBe('CUSTOMER_MADE_CONTACT');
  });

  it('never marks an already-collected vehicle as a no-show', () => {
    const result = evaluateNoShow({ status: 'ACTIVE', startDate: PICKUP }, hoursAfter(48));
    expect(result.isNoShow).toBe(false);
    expect(result.reason).toBe('NOT_AWAITING_PICKUP');
  });

  it('never re-marks a booking that is already cancelled', () => {
    expect(
      evaluateNoShow({ status: 'CANCELLED', startDate: PICKUP }, hoursAfter(48)).isNoShow,
    ).toBe(false);
  });
});

describe('selectNoShowBookings — the sweep that auto-releases vehicles', () => {
  it('picks out only the bookings past grace with no contact', () => {
    const bookings = [
      { id: 'lapsed', status: 'CONFIRMED', startDate: hoursBefore(5) },
      { id: 'still-in-grace', status: 'CONFIRMED', startDate: hoursBefore(1) },
      {
        id: 'contacted',
        status: 'CONFIRMED',
        startDate: hoursBefore(5),
        customerContactedAt: PICKUP,
      },
      { id: 'on-the-road', status: 'ACTIVE', startDate: hoursBefore(5) },
    ];
    expect(selectNoShowBookings(bookings, PICKUP).map((b) => b.id)).toEqual(['lapsed']);
  });
});

describe('reviewRepeatNoShows — PRD §6.7 "flag, never auto-blacklist"', () => {
  const NOW = at('2026-09-01T00:00:00Z');
  const noShow = (iso: string) => ({ reason: 'NO_SHOW', createdAt: at(iso) });

  it('counts only no-shows, not ordinary cancellations', () => {
    const history = [
      noShow('2026-08-01T00:00:00Z'),
      { reason: 'CUSTOMER_REQUEST', createdAt: at('2026-08-02T00:00:00Z') },
      { reason: 'LATE_CANCELLATION', createdAt: at('2026-08-03T00:00:00Z') },
    ];
    expect(countNoShowsInWindow(history, NOW)).toBe(1);
  });

  it('ignores no-shows that have aged out of the 6-month window', () => {
    const history = [noShow('2026-08-01T00:00:00Z'), noShow('2026-01-01T00:00:00Z')];
    expect(countNoShowsInWindow(history, NOW)).toBe(1);
  });

  it('flags at the threshold', () => {
    const history = Array.from({ length: REPEAT_NO_SHOW_THRESHOLD }, (_, i) =>
      noShow(`2026-0${i + 6}-01T00:00:00Z`),
    );
    const review = reviewRepeatNoShows(history, NOW);
    expect(review.noShowCount).toBe(REPEAT_NO_SHOW_THRESHOLD);
    expect(review.flaggedForReview).toBe(true);
  });

  it('does not flag a single no-show', () => {
    expect(reviewRepeatNoShows([noShow('2026-08-01T00:00:00Z')], NOW).flaggedForReview).toBe(false);
  });

  it('NEVER auto-blacklists, however many no-shows there are', () => {
    // PRD §6.7 is explicit. This is the test that stops a future
    // "improvement" from turning the review flag into a ban.
    const history = Array.from({ length: 12 }, () => noShow('2026-08-01T00:00:00Z'));
    const review = reviewRepeatNoShows(history, NOW);
    expect(review.flaggedForReview).toBe(true);
    expect(review.autoBlacklist).toBe(false);
  });

  it('handles a customer with no history', () => {
    expect(reviewRepeatNoShows([], NOW)).toMatchObject({ noShowCount: 0, flaggedForReview: false });
  });
});
