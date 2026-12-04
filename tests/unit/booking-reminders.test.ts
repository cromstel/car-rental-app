import { describe, expect, it } from 'vitest';

import {
  PICKUP_REMINDER_LEAD_HOURS,
  RETURN_REMINDER_LEAD_HOURS,
  evaluateReminder,
  selectDueReminders,
  type ReminderEligibleBooking,
} from '@/lib/booking/reminders';

/**
 * The booking-reminder sweep rules.
 *
 * The sweep endpoint is idempotent through the stamps on the booking
 * (`pickupReminderSentAt` / `returnReminderSentAt`), and these tests
 * pin the half that decides *whether* a reminder is due at all.
 *
 * The lead times are engineering defaults to confirm with operations,
 * not PRD requirements — so the tests reference the constants rather
 * than hard-coding 24, which keeps them honest if operations moves
 * the value.
 */

const NOW = new Date('2026-12-04T12:00:00.000Z');

const hoursFromNow = (hours: number) => new Date(NOW.getTime() + hours * 60 * 60 * 1000);

const booking = (overrides: Partial<ReminderEligibleBooking> = {}): ReminderEligibleBooking => ({
  id: 'BK-1',
  status: 'CONFIRMED',
  startDate: hoursFromNow(12),
  endDate: hoursFromNow(48),
  pickupReminderSentAt: null,
  returnReminderSentAt: null,
  ...overrides,
});

describe('evaluateReminder — pickup', () => {
  it('is due inside the lead window before pickup', () => {
    const decision = evaluateReminder(booking(), 'PICKUP', NOW);
    expect(decision.reason).toBeUndefined();
    expect(decision.kind).toBe('PICKUP');
  });

  it('is not due before the lead window opens', () => {
    const decision = evaluateReminder(
      booking({ startDate: hoursFromNow(PICKUP_REMINDER_LEAD_HOURS + 1) }),
      'PICKUP',
      NOW,
    );
    expect(decision.reason).toBe('NOT_YET_DUE');
  });

  it('is due exactly at the moment the window opens', () => {
    const decision = evaluateReminder(
      booking({ startDate: hoursFromNow(PICKUP_REMINDER_LEAD_HOURS) }),
      'PICKUP',
      NOW,
    );
    expect(decision.reason).toBeUndefined();
  });

  it('is stale once the pickup date is well past', () => {
    const decision = evaluateReminder(booking({ startDate: hoursFromNow(-48) }), 'PICKUP', NOW);
    expect(decision.reason).toBe('STALE');
  });

  it('is skipped when the booking has already been reminded', () => {
    const decision = evaluateReminder(
      booking({ pickupReminderSentAt: hoursFromNow(-1) }),
      'PICKUP',
      NOW,
    );
    expect(decision.reason).toBe('ALREADY_SENT');
  });

  it('is skipped for a booking that is not confirmed', () => {
    // A PENDING booking is not a vehicle the customer is coming to
    // collect — the branch confirms it when payment lands.
    const decision = evaluateReminder(booking({ status: 'PENDING' }), 'PICKUP', NOW);
    expect(decision.reason).toBe('WRONG_STATUS');
  });

  it('is skipped for a booking that has already been picked up', () => {
    const decision = evaluateReminder(booking({ status: 'ACTIVE' }), 'PICKUP', NOW);
    expect(decision.reason).toBe('WRONG_STATUS');
  });
});

describe('evaluateReminder — return', () => {
  it('is due inside the lead window before the return date', () => {
    const decision = evaluateReminder(
      booking({ status: 'ACTIVE', endDate: hoursFromNow(6) }),
      'RETURN',
      NOW,
    );
    expect(decision.reason).toBeUndefined();
  });

  it('is not due before the lead window opens', () => {
    const decision = evaluateReminder(
      booking({
        status: 'ACTIVE',
        endDate: hoursFromNow(RETURN_REMINDER_LEAD_HOURS + 1),
      }),
      'RETURN',
      NOW,
    );
    expect(decision.reason).toBe('NOT_YET_DUE');
  });

  it('is skipped for a booking that is not active', () => {
    // The booking becomes ACTIVE when the pickup inspection is filed —
    // that is the point at which the customer actually has the vehicle.
    const decision = evaluateReminder(
      booking({ status: 'CONFIRMED', endDate: hoursFromNow(6) }),
      'RETURN',
      NOW,
    );
    expect(decision.reason).toBe('WRONG_STATUS');
  });

  it('is skipped when the return reminder has already been sent', () => {
    const decision = evaluateReminder(
      booking({
        status: 'ACTIVE',
        endDate: hoursFromNow(6),
        returnReminderSentAt: hoursFromNow(-1),
      }),
      'RETURN',
      NOW,
    );
    expect(decision.reason).toBe('ALREADY_SENT');
  });

  it('does not use the pickup stamp to skip the return reminder', () => {
    // The two stamps are independent: a customer reminded about pickup
    // still needs to be reminded about the return.
    const decision = evaluateReminder(
      booking({
        status: 'ACTIVE',
        endDate: hoursFromNow(6),
        pickupReminderSentAt: hoursFromNow(-1),
      }),
      'RETURN',
      NOW,
    );
    expect(decision.reason).toBeUndefined();
  });
});

describe('selectDueReminders', () => {
  it('returns nothing when no booking is due', () => {
    // Pickup is two days out — the lead window has not opened — and the
    // booking is not active, so the return reminder does not apply either.
    expect(
      selectDueReminders(
        [booking({ startDate: hoursFromNow(48), endDate: hoursFromNow(96) })],
        NOW,
      ),
    ).toHaveLength(0);
  });

  it('returns the pickup reminder for a confirmed booking near pickup', () => {
    const due = selectDueReminders([booking()], NOW);
    expect(due).toHaveLength(1);
    expect(due[0].kind).toBe('PICKUP');
  });

  it('returns the return reminder for an active booking near return', () => {
    const due = selectDueReminders(
      [booking({ status: 'ACTIVE', startDate: hoursFromNow(-24), endDate: hoursFromNow(6) })],
      NOW,
    );
    expect(due).toHaveLength(1);
    expect(due[0].kind).toBe('RETURN');
  });

  it('never returns both reminders for one booking', () => {
    // The two reminders are mutually exclusive by status: a booking is
    // CONFIRMED until the pickup inspection is filed and ACTIVE after,
    // so the pickup reminder goes out before the booking becomes
    // eligible for the return one — never alongside it.
    const confirmed = selectDueReminders(
      [booking({ status: 'CONFIRMED', startDate: hoursFromNow(2), endDate: hoursFromNow(6) })],
      NOW,
    );
    expect(confirmed.map((entry) => entry.kind)).toEqual(['PICKUP']);

    const active = selectDueReminders(
      [booking({ status: 'ACTIVE', startDate: hoursFromNow(2), endDate: hoursFromNow(6) })],
      NOW,
    );
    expect(active.map((entry) => entry.kind)).toEqual(['RETURN']);
  });

  it('excludes a booking whose reminder was already sent', () => {
    expect(
      selectDueReminders([booking({ pickupReminderSentAt: hoursFromNow(-1) })], NOW),
    ).toHaveLength(0);
  });
});
