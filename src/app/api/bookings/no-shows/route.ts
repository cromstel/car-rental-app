import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireSweepAccess } from '@/lib/auth/sweep-auth';
import {
  CANCELLABLE_BOOKING_STATUSES,
  NO_SHOW_GRACE_HOURS,
  evaluateNoShow,
  noShowGraceExpiresAt,
  reviewRepeatNoShows,
  selectNoShowBookings,
} from '@/lib/booking/cancellation';
import { executeCancellation } from '@/lib/booking/execute-cancellation';
import { notifyNoShow } from '@/lib/notifications/events';

/**
 * No-show sweep — PRD §6.7.
 *
 * `GET` lists bookings whose 2-hour grace window has lapsed with no
 * arrival and no contact. `POST` marks them: `NO_SHOW`, the same 5% fee
 * tier as a late cancellation, and the vehicle released back to
 * `AVAILABLE` so the branch can rebook it.
 *
 * **Why this is a route rather than a background job (flagged, AGENT.md
 * §7).** PRD §6.7 says the vehicle is released "once the grace window
 * lapses", which implies something fires on a timer. There is no
 * scheduler in this stack yet (IMPLEMENT.md §16 lists notifications and a
 * quarterly review job as pending infrastructure), so this is built as an
 * idempotent endpoint that does the right thing however often it is
 * called: a cron, a queue worker or a branch manager pressing a button can
 * all drive it, and none of them can double-charge, because a booking
 * already moved out of PENDING/CONFIRMED is skipped. Wiring the timer is
 * the remaining step, not rewriting the logic.
 *
 * The window is generous on purpose: a booking is only swept if it started
 * within the last 14 days. A vehicle that has sat "confirmed" since last
 * quarter is a data problem, and quietly charging that customer 5% on the
 * next sweep would make it a money problem too.
 */
const MAX_SWEEP_LOOKBACK_DAYS = 14;

const loadCandidates = async (now: Date) => {
  const lookbackStart = new Date(now.getTime() - MAX_SWEEP_LOOKBACK_DAYS * 24 * 60 * 60 * 1000);
  const graceCutoff = new Date(now.getTime() - NO_SHOW_GRACE_HOURS * 60 * 60 * 1000);

  return prisma.booking.findMany({
    where: {
      status: { in: [...CANCELLABLE_BOOKING_STATUSES] },
      startDate: { gte: lookbackStart, lt: graceCutoff },
      customerContactedAt: null,
    },
    include: {
      customer: { select: { id: true, fullName: true, phone: true } },
      vehicle: { select: { id: true, make: true, model: true, plateNumber: true } },
    },
    orderBy: { startDate: 'asc' },
  });
};

export const GET = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/bookings/no-shows',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;
  const now = new Date();

  const candidates = await loadCandidates(now);
  // The database query narrows; `evaluateNoShow` decides. Keeping the
  // decision in the tested module rather than trusting the `where` clause
  // is what stops the two drifting apart.
  const lapsed = selectNoShowBookings(candidates, now);

  return NextResponse.json({
    graceWindowHours: NO_SHOW_GRACE_HOURS,
    bookings: lapsed.map((booking) => ({
      id: booking.id,
      startDate: booking.startDate,
      graceExpiredAt: noShowGraceExpiresAt(booking.startDate),
      customer: booking.customer,
      vehicle: booking.vehicle,
      totalGhs: booking.totalGhs,
    })),
  });
};

export const POST = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/bookings/no-shows',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;
  const now = new Date();

  const body = await request.json().catch(() => ({}));
  // An explicit list marks just those bookings (a staff member confirming
  // one no-show from the dashboard); no list sweeps everything lapsed.
  const requestedIds: string[] | null = Array.isArray(body?.bookingIds) ? body.bookingIds : null;

  const candidates = await loadCandidates(now);
  const lapsed = selectNoShowBookings(candidates, now).filter(
    (booking) => !requestedIds || requestedIds.includes(booking.id),
  );

  type MarkedEntry = Awaited<ReturnType<typeof executeCancellation>> & {
    customer: (typeof lapsed)[number]['customer'];
    vehicle: (typeof lapsed)[number]['vehicle'];
  };
  const marked: MarkedEntry[] = [];
  const skipped: { id: string; reason: string }[] = [];

  // Sequential on purpose: each cancellation opens its own transaction and
  // may call Paystack. A sweep of a few dozen bookings is not worth the
  // lock contention of firing them all at once, and Paystack rate-limits.
  // Expressed as a reduce over a promise chain rather than a for-of loop
  // because the Airbnb config bans the latter.
  await lapsed.reduce(
    (chain, booking) =>
      chain.then(async () => {
        // Re-evaluated immediately before acting — a sweep can take long
        // enough for the customer to walk in and for staff to log contact.
        const fresh = await prisma.booking.findUnique({
          where: { id: booking.id },
          select: { status: true, startDate: true, customerContactedAt: true },
        });
        if (!fresh || !evaluateNoShow(fresh, new Date()).isNoShow) {
          skipped.push({ id: booking.id, reason: 'No longer a no-show' });
          return;
        }

        const outcome = await executeCancellation({
          bookingId: booking.id,
          initiatedBy: 'SYSTEM',
          noShow: true,
          now,
        });
        // After the cancellation has committed and the Paystack reversal has
        // been attempted — `executeCancellation` does both before it
        // returns. `notifyNoShow` is best-effort and swallows its own
        // failures, so a provider outage cannot fail the sweep.
        await notifyNoShow({ bookingId: booking.id, feeGhs: outcome.feeGhs });
        marked.push({ ...outcome, customer: booking.customer, vehicle: booking.vehicle });
      }),
    Promise.resolve(),
  );

  // Repeat-no-show review for every customer touched by this sweep. PRD
  // §6.7: surfaced for staff review, never an automatic blacklist.
  const customerIds = [...new Set(lapsed.map((booking) => booking.customerId))];
  const histories = await prisma.cancellationRecord.findMany({
    where: { customerId: { in: customerIds } },
    select: { customerId: true, reason: true, createdAt: true },
  });
  const flagged = customerIds
    .map((customerId) => ({
      customerId,
      ...reviewRepeatNoShows(
        histories.filter((record) => record.customerId === customerId),
        now,
      ),
    }))
    .filter((review) => review.flaggedForReview);

  return NextResponse.json({ markedCount: marked.length, marked, skipped, flagged });
};
