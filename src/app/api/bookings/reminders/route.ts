import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireSweepAccess } from '@/lib/auth/sweep-auth';
import {
  PICKUP_REMINDER_LEAD_HOURS,
  RETURN_REMINDER_LEAD_HOURS,
  selectDueReminders,
  type BookingReminderKind,
  type ReminderEligibleBooking,
} from '@/lib/booking/reminders';
import { notifyPickupReminder, notifyReturnReminder } from '@/lib/notifications/events';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Booking reminder sweep — PRD §6.15 (pickup and return reminders).
 *
 * `GET` lists the bookings whose reminder window is open. `POST` sends
 * the reminders and stamps the booking so a second run does not send
 * them again.
 *
 * **Why this is a route rather than a background timer.** There is no
 * scheduler in this stack yet (IMPLEMENT.md §16 lists notifications and
 * a quarterly review job as pending infrastructure), so there is nothing
 * that could "fire" on its own. This is therefore built as an idempotent
 * endpoint that does the right thing however often it is called: a cron
 * job, a queue worker or a branch manager pressing a button can all
 * drive it as-is. Wiring the timer is the remaining step, not
 * rewriting the logic.
 *
 * **How idempotency is achieved — and why it needs the stamp.**
 * A reminder is a courtesy, not a state change: nothing in the booking
 * flips because a reminder was sent, and the send itself cannot be
 * rolled back. So there is no transition for the sweep to detect the
 * way the invoice sweep detects `ISSUED` → `OVERDUE` or the no-show
 * sweep detects `CONFIRMED` → `NO_SHOW`. Without a durable marker, a
 * second run inside the same window would send the customer the same
 * reminder twice — which is worse than not sending it, because it reads
 * as spam and trains people to ignore the message that matters.
 *
 * `Booking.pickupReminderSentAt` and `Booking.returnReminderSentAt` are
 * that marker. The stamp is written in the same transaction as the
 * eligibility re-check and BEFORE the notification goes out (see the
 * note at the write below).
 *
 * **The lead times are engineering defaults to confirm with
 * operations.** PRD §6.15 requires a pickup reminder and a return
 * reminder but does not state how far ahead they should fire. The
 * values live in `lib/booking/reminders.ts` as named constants so
 * confirming them with operations is a one-line change.
 *
 * **Scope: customers only.** A booking that has not been paid for or
 * confirmed is not a vehicle the customer is coming to collect, so the
 * pickup reminder only goes to `CONFIRMED` bookings and the return
 * reminder only to `ACTIVE` ones.
 */

/**
 * Bookings that could be due either reminder.
 *
 * The query narrows the status and the date range; `selectDueReminders`
 * decides. The date window is deliberately wide — from a few days before
 * the earliest possible lead time to a few days after the latest possible
 * stale cutoff — because the lead times are constants in another module
 * and duplicating their arithmetic here is how the two would drift.
 */
const loadCandidates = async () =>
  prisma.booking.findMany({
    where: {
      status: { in: ['CONFIRMED', 'ACTIVE'] },
    },
    include: {
      customer: { select: { id: true, fullName: true, phone: true, email: true } },
      vehicle: { select: { id: true, make: true, model: true, plateNumber: true } },
    },
    orderBy: { startDate: 'asc' },
  });

type Candidate = Awaited<ReturnType<typeof loadCandidates>>[number];

const toEligible = (booking: Candidate): ReminderEligibleBooking => ({
  id: booking.id,
  status: booking.status,
  startDate: booking.startDate,
  endDate: booking.endDate,
  pickupReminderSentAt: booking.pickupReminderSentAt,
  returnReminderSentAt: booking.returnReminderSentAt,
});

export const GET = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/bookings/reminders',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'ADMIN',
  );
  if (denied.denied) return denied.denied;
  const now = new Date();

  const candidates = await loadCandidates();
  const due = selectDueReminders(candidates.map(toEligible), now);
  const byId = new Map(candidates.map((booking) => [booking.id, booking]));

  return NextResponse.json({
    pickupReminderLeadHours: PICKUP_REMINDER_LEAD_HOURS,
    returnReminderLeadHours: RETURN_REMINDER_LEAD_HOURS,
    reminders: due.map((decision) => {
      const booking = byId.get(decision.id)!;
      return {
        id: decision.id,
        kind: decision.kind,
        subjectDate: decision.subjectDate,
        customer: booking.customer,
        vehicle: booking.vehicle,
      };
    }),
    total: due.length,
  });
};

export const POST = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/bookings/reminders',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'ADMIN',
  );
  if (denied.denied) return denied.denied;
  const now = new Date();

  const body = await request.json().catch(() => ({}));
  // An explicit list sends just those reminders (a branch manager
  // reminding one customer by hand); no list sweeps everything due.
  const requestedIds: string[] | null = Array.isArray(body?.bookingIds) ? body.bookingIds : null;

  const candidates = await loadCandidates();
  const due = selectDueReminders(candidates.map(toEligible), now).filter(
    (decision) => !requestedIds || requestedIds.includes(decision.id),
  );

  const sent: {
    id: string;
    kind: BookingReminderKind;
    subjectDate: Date;
    customer: Candidate['customer'];
    vehicle: Candidate['vehicle'];
  }[] = [];
  const skipped: { id: string; kind: BookingReminderKind; reason: string }[] = [];

  // Sequential on purpose: each booking opens its own transaction and then
  // calls out to the notification providers, which rate-limit. A sweep of a
  // few dozen bookings is not worth firing them all at once. Expressed as a
  // reduce over a promise chain rather than a for-of loop because the
  // Airbnb config bans the latter.
  await due.reduce(
    (chain, decision) =>
      chain.then(async () => {
        // Re-read inside the transaction and re-check the window: the list
        // above may be stale by the time the sweep reaches this booking, and
        // a booking that has since been picked up, returned or already
        // reminded must not be reminded again.
        const claimed = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
          const fresh = await tx.booking.findUnique({
            where: { id: decision.id },
            select: {
              id: true,
              status: true,
              startDate: true,
              endDate: true,
              pickupReminderSentAt: true,
              returnReminderSentAt: true,
            },
          });
          if (!fresh) return { claimed: false as const, reason: 'Booking not found' };

          const recheck = selectDueReminders([fresh], new Date()).find(
            (entry) => entry.kind === decision.kind,
          );
          if (!recheck) {
            // The stamp was written by another run between the query and
            // this transaction, or the booking moved out of the window.
            const alreadySent =
              decision.kind === 'PICKUP' ? fresh.pickupReminderSentAt : fresh.returnReminderSentAt;
            return {
              claimed: false as const,
              reason: alreadySent ? 'Already sent' : 'No longer due',
            };
          }

          // The stamp is written HERE, inside the transaction, and BEFORE
          // the notification goes out.
          //
          // Before the notification would be the wrong order for a state
          // change — but this is not a state change, it is a record that
          // the courtesy has been extended. Stamping first means a crash
          // between the stamp and the send loses one reminder, whereas
          // stamping after means a crash between the send and the stamp
          // sends the same reminder again on the next run. A missing
          // reminder is recoverable; a duplicate one is not — it is what
          // makes people ignore the messages that matter.
          await tx.booking.update({
            where: { id: fresh.id },
            data:
              decision.kind === 'PICKUP'
                ? { pickupReminderSentAt: new Date() }
                : { returnReminderSentAt: new Date() },
          });
          return { claimed: true as const };
        });

        if (!claimed.claimed) {
          skipped.push({ id: decision.id, kind: decision.kind, reason: claimed.reason });
          return;
        }

        // AFTER the transaction has committed — same rule as every other
        // notification in this codebase: a provider timeout must never be
        // able to roll back a change that has already been made.
        // `notifyPickupReminder` / `notifyReturnReminder` are best-effort
        // and swallow their own failures, so a provider outage cannot fail
        // the sweep.
        if (decision.kind === 'PICKUP') {
          await notifyPickupReminder(decision.id);
        } else {
          await notifyReturnReminder(decision.id);
        }

        const booking = candidates.find((entry) => entry.id === decision.id)!;
        sent.push({
          id: decision.id,
          kind: decision.kind,
          subjectDate: decision.subjectDate,
          customer: booking.customer,
          vehicle: booking.vehicle,
        });
      }),
    Promise.resolve(),
  );

  return NextResponse.json({ sentCount: sent.length, sent, skipped });
};
