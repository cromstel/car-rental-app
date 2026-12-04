/**
 * Which bookings are due a pickup or return reminder, and when.
 *
 * Pure, unit-tested, no database — the same split the project already
 * uses for every other booking rule:
 *   - `lib/booking/inspection.ts` (pure rules) vs
 *     `lib/booking/execute-inspection.ts` (database shell)
 *   - `lib/booking/cancellation.ts` (pure rules) vs
 *     `lib/booking/execute-cancellation.ts` (database shell)
 *
 * The route (`app/api/bookings/reminders/route.ts`) narrows the query;
 * this module decides. Keeping the decision here is what stops the
 * `where` clause and the rule from drifting apart.
 */

export const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * How far ahead of pickup the pickup reminder fires.
 *
 * **ENGINEERING DEFAULT — TO CONFIRM WITH OPERATIONS.**
 *
 * PRD §6.15 requires a pickup reminder but does not state a lead time,
 * so this is a chosen value, not a specified one. 24 hours is the
 * default because it is long enough for a customer who has not yet
 * arranged transport to do so, and short enough that the reminder
 * still feels current. It is declared as a named constant so
 * confirming it with operations is a one-line change.
 *
 * The same applies to `RETURN_REMINDER_LEAD_HOURS` below.
 */
export const PICKUP_REMINDER_LEAD_HOURS = 24;

/**
 * How far ahead of the return date the return reminder fires.
 *
 * **ENGINEERING DEFAULT — TO CONFIRM WITH OPERATIONS.** Same reasoning
 * as `PICKUP_REMINDER_LEAD_HOURS`.
 */
export const RETURN_REMINDER_LEAD_HOURS = 24;

/**
 * How long after the pickup date the pickup reminder is still worth
 * sending.
 *
 * **ENGINEERING DEFAULT — TO CONFIRM WITH OPERATIONS.** A customer
 * turning up a day late still needs to be told the pickup is on, but a
 * booking that started last week does not.
 */
export const PICKUP_REMINDER_STALE_HOURS = 24;

/**
 * How long after the return date the return reminder is still worth
 * sending.
 *
 * **ENGINEERING DEFAULT — TO CONFIRM WITH OPERATIONS.** Mirrors
 * `PICKUP_REMINDER_STALE_HOURS`.
 */
export const RETURN_REMINDER_STALE_HOURS = 24;

/** The two reminders this module knows how to schedule. */
export type BookingReminderKind = 'PICKUP' | 'RETURN';

export type ReminderEligibleBooking = {
  id: string;
  status: string;
  startDate: Date;
  endDate: Date;
  pickupReminderSentAt: Date | null;
  returnReminderSentAt: Date | null;
};

export type ReminderDecision = {
  /** The booking. */
  id: string;
  kind: BookingReminderKind;
  /** The date the reminder is about. */
  subjectDate: Date;
  /** Why it was skipped, when it was not sent. */
  reason?: string;
};

/**
 * Why a booking is not due a reminder.
 *
 * `NOT_YET_DUE` means the window has not opened; `ALREADY_SENT` means a
 * previous run stamped it; `WRONG_STATUS` means the booking is not in
 * the state this reminder applies to; `STALE` means the event has
 * passed.
 */
export type ReminderSkipReason = 'NOT_YET_DUE' | 'ALREADY_SENT' | 'WRONG_STATUS' | 'STALE';

/**
 * The status a booking must be in for each reminder.
 *
 * A pickup reminder goes to a booking that has been confirmed but not
 * yet collected — `CONFIRMED` only. `PENDING` is excluded on purpose:
 * a booking that has not been paid for or confirmed is not a vehicle
 * the customer is coming to collect, and reminding them of it would
 * be telling them about a booking that may not exist. The branch
 * confirms the booking when payment lands (the Paystack webhook), so
 * the reminder follows the confirmation.
 *
 * A return reminder goes to a booking that is out on the road —
 * `ACTIVE` only. The booking becomes `ACTIVE` when the pickup
 * inspection is filed (lib/booking/execute-inspection.ts), which is
 * also the point at which the customer actually has the vehicle.
 */
export const REMINDER_ELIGIBLE_STATUSES: Record<BookingReminderKind, readonly string[]> = {
  PICKUP: ['CONFIRMED'],
  RETURN: ['ACTIVE'],
};

const windowFor = (kind: BookingReminderKind) => {
  const leadHours = kind === 'PICKUP' ? PICKUP_REMINDER_LEAD_HOURS : RETURN_REMINDER_LEAD_HOURS;
  const staleHours = kind === 'PICKUP' ? PICKUP_REMINDER_STALE_HOURS : RETURN_REMINDER_STALE_HOURS;
  return { leadHours, staleHours };
};

/**
 * Is this booking due a reminder of this kind, right now?
 *
 * Returns the decision — including the reason it was skipped, so the
 * endpoint can report *why* a booking was not swept rather than
 * silently omitting it.
 */
export const evaluateReminder = (
  booking: ReminderEligibleBooking,
  kind: BookingReminderKind,
  now: Date,
): ReminderDecision => {
  const subjectDate = kind === 'PICKUP' ? booking.startDate : booking.endDate;
  const { leadHours, staleHours } = windowFor(kind);

  const sentAt = kind === 'PICKUP' ? booking.pickupReminderSentAt : booking.returnReminderSentAt;
  if (sentAt) {
    return { id: booking.id, kind, subjectDate, reason: 'ALREADY_SENT' };
  }

  if (!REMINDER_ELIGIBLE_STATUSES[kind].includes(booking.status)) {
    return { id: booking.id, kind, subjectDate, reason: 'WRONG_STATUS' };
  }

  const opensAt = subjectDate.getTime() - leadHours * MS_PER_HOUR;
  const closesAt = subjectDate.getTime() + staleHours * MS_PER_HOUR;
  const at = now.getTime();

  if (at < opensAt) {
    return { id: booking.id, kind, subjectDate, reason: 'NOT_YET_DUE' };
  }
  if (at > closesAt) {
    return { id: booking.id, kind, subjectDate, reason: 'STALE' };
  }

  return { id: booking.id, kind, subjectDate };
};

/**
 * The bookings that are due a reminder of either kind.
 *
 * The caller narrows the query; this decides. A booking can be due both
 * reminders in principle (a one-day rental whose pickup and return
 * reminders share a window), so both are returned — each carries its
 * own `kind`.
 */
export const selectDueReminders = (
  bookings: ReminderEligibleBooking[],
  now: Date,
): ReminderDecision[] =>
  bookings
    .flatMap((booking) =>
      (['PICKUP', 'RETURN'] as BookingReminderKind[]).map((kind) =>
        evaluateReminder(booking, kind, now),
      ),
    )
    .filter((decision) => !decision.reason);
