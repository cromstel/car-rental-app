/**
 * Vehicle availability — PRD §6.5 ("Real-time availability calendar,
 * preventing double-booking").
 *
 * Deliberately pure / framework-free (no Prisma import) so it is genuinely
 * unit-testable per IMPLEMENT.md §8, the same way lib/pricing and lib/tax
 * are. The database layer hands it rows; it decides. The one deliberate
 * exception is `resolveTurnaroundMinutes()` below, which reads the
 * environment on purpose — through a parameter, so the rest of the module
 * stays pure and testable without a mocked `process.env`.
 *
 * THE OVERLAP RULE, stated once so every caller agrees: a rental occupies
 * the HALF-OPEN interval `[start, end)`. Two rentals conflict when
 * `aStart < bEnd && bStart < aEnd`. The consequence worth being explicit
 * about is that a rental ending at 10:00 does NOT conflict with one
 * starting at 10:00 — back-to-back bookings on the same vehicle are legal.
 * If CIT wants a turnaround gap for cleaning and inspection (PRD §6.10),
 * that is a deliberate business rule to add via `turnaroundMinutes`, not
 * something to smuggle in by making the comparison inclusive.
 *
 * ---------------------------------------------------------------------
 * TURNAROUND BUFFER — CIT HAS NOT DECIDED ON A DURATION. THE DEFAULT IS 0.
 * ---------------------------------------------------------------------
 * `TURNAROUND_MINUTES` / `BOOKING_TURNAROUND_MINUTES` are the ONE home of
 * this rule, and both default to 0, which reproduces today's behaviour:
 * a vehicle can be re-let the instant it is returned. PRD §6.10 describes
 * the return inspection but sets no duration for it, so picking a number
 * here would be inventing a business rule CIT never made and quietly
 * degrading fleet utilisation on top of it. TODO-CHECKLIST.md §16 (the
 * "also outstanding" note, item 5) records this as an open decision.
 *
 * To switch it on: set `BOOKING_TURNAROUND_MINUTES=120` (or any whole
 * number of minutes) in the environment. Nothing else changes — both
 * call sites (GET /api/availability and POST /api/bookings) read the
 * resolved value, so the search and the booking endpoint can never
 * disagree about whether a vehicle is free.
 */

export type BookingPeriod = {
  startDate: Date;
  endDate: Date;
};

/**
 * Booking statuses that hold a vehicle. A cancelled, completed or no-show
 * booking must NOT block a new one — releasing the vehicle on a no-show is
 * an explicit PRD §6.7 requirement, and this is the list that makes it
 * true everywhere rather than in one query's `where` clause.
 */
export const BLOCKING_BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'ACTIVE'] as const;
export type BlockingBookingStatus = (typeof BLOCKING_BOOKING_STATUSES)[number];

export const isBlockingStatus = (status: string): boolean =>
  (BLOCKING_BOOKING_STATUSES as readonly string[]).includes(status);

/** Vehicle statuses that can be rented at all — PRD §6.3. */
export const isRentableStatus = (status: string): boolean => status === 'AVAILABLE';

export type ExistingBooking = {
  id: string;
  vehicleId: string;
  startDate: Date;
  endDate: Date;
  status: string;
};

export type CandidateVehicle = {
  id: string;
  status: string;
};

/** Validate a requested rental window. Throws rather than silently
 * returning "nothing available", which would be indistinguishable from a
 * genuinely full fleet. */
export const assertValidPeriod = (period: BookingPeriod): void => {
  if (Number.isNaN(period.startDate.getTime()) || Number.isNaN(period.endDate.getTime())) {
    throw new Error('Pickup and return dates must be valid dates');
  }
  if (period.endDate <= period.startDate) {
    throw new Error('Return date must be after the pickup date');
  }
};

/** Half-open interval overlap — see the header note. */
export const periodsOverlap = (a: BookingPeriod, b: BookingPeriod): boolean =>
  a.startDate < b.endDate && b.startDate < a.endDate;

/**
 * Environment variable that overrides the turnaround buffer, in minutes.
 * Registered (as `optional`) in src/lib/env/registry.ts so it appears in
 * `.env.example` / `.env.production.example` and is audited by
 * `npm run check:env`.
 */
export const TURNAROUND_MINUTES_ENV_VAR = 'BOOKING_TURNAROUND_MINUTES';

/**
 * The turnaround buffer applied between bookings, in minutes.
 *
 * DEFAULT 0 — this is CIT's decision, not ours (see the module header and
 * TODO-CHECKLIST.md §16 "also outstanding" item 5). PRD §6.10 describes the
 * return inspection but sets no duration, so 0 preserves current behaviour
 * (a vehicle can be re-let the instant it is returned) until CIT says
 * otherwise. Set `BOOKING_TURNAROUND_MINUTES=120` to enable a 2-hour
 * cleaning/inspection gap.
 */
export const TURNAROUND_MINUTES = 0;

/**
 * Resolve the effective turnaround buffer from the environment, falling
 * back to {@link TURNAROUND_MINUTES} (0). Kept in this pure module as a
 * separate function — rather than reading `process.env` inline — so the
 * rest of the module stays unit-testable without a mocked environment, and
 * so there is exactly one place that interprets the variable.
 *
 * Invalid values (non-numeric, negative, non-integer) are ignored with a
 * warning rather than throwing: a malformed config must not take the
 * booking endpoint down with it, and the safe fallback is the documented
 * default of 0.
 */
export const resolveTurnaroundMinutes = (
  env: Record<string, string | undefined> = process.env,
): number => {
  const raw = env[TURNAROUND_MINUTES_ENV_VAR];
  if (raw === undefined || raw.trim() === '') return TURNAROUND_MINUTES;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
    process.emitWarning(
      `Ignoring invalid ${TURNAROUND_MINUTES_ENV_VAR}=${JSON.stringify(raw)} — ` +
        `expected a non-negative whole number of minutes; falling back to ${TURNAROUND_MINUTES}.`,
      'BookingConfigWarning',
    );
    return TURNAROUND_MINUTES;
  }
  return parsed;
};

/**
 * Why a conflict is a conflict. `ALREADY_BOOKED` means the requested window
 * genuinely overlaps another rental's own `[start, end)`. `TURNAROUND`
 * means it doesn't — the vehicle is booked for an earlier period and the
 * requested start falls inside that booking's post-return turnaround
 * (cleaning / inspection) window. The two deserve different customer-facing
 * wording, so they are distinct reasons rather than one boolean.
 */
export type ConflictReason = 'ALREADY_BOOKED' | 'TURNAROUND';

/** The end of the window a booking occupies once the turnaround buffer is
 * applied: its own `endDate` plus `turnaroundMinutes`. Returned so callers
 * can tell the customer exactly when the vehicle becomes available again
 * ("back from 14:00 on the 10th"), not just that it isn't. */
export const occupiedEndDate = (existing: ExistingBooking, turnaroundMinutes = 0): Date =>
  new Date(existing.endDate.getTime() + turnaroundMinutes * 60 * 1000);

/**
 * The same rule as {@link bookingBlocksPeriod}, but returning WHY the
 * booking blocks instead of just whether it does.
 *
 * With `turnaroundMinutes > 0`, a requested window that starts inside the
 * buffer (but after the booking's own end) is a `TURNAROUND` conflict,
 * while a true overlap of the rental period itself is `ALREADY_BOOKED`.
 * With the default `0` the two coincide and every conflict is
 * `ALREADY_BOOKED` — the module's documented default.
 */
export const bookingConflictReason = (
  existing: ExistingBooking,
  requested: BookingPeriod,
  turnaroundMinutes = 0,
): false | ConflictReason => {
  if (!isBlockingStatus(existing.status)) return false;
  if (!periodsOverlap(existing, requested)) {
    // No overlap with the rental itself — but the buffer may still reach
    // into the requested window from the booking's end.
    if (
      turnaroundMinutes > 0 &&
      periodsOverlap(
        {
          startDate: existing.endDate,
          endDate: occupiedEndDate(existing, turnaroundMinutes),
        },
        requested,
      )
    ) {
      return 'TURNAROUND';
    }
    return false;
  }
  return 'ALREADY_BOOKED';
};

/**
 * Optional turnaround buffer: treats each existing booking as occupying
 * its window plus `turnaroundMinutes` afterwards, so a vehicle isn't
 * re-let before it can be cleaned and inspected.
 *
 * {@link bookingConflictReason} is the same rule expressed as a reason
 * rather than a boolean; this stays a plain boolean so its meaning
 * ("does this booking block the requested window?") cannot be misread.
 */
export const bookingBlocksPeriod = (
  existing: ExistingBooking,
  requested: BookingPeriod,
  turnaroundMinutes = 0,
): boolean => bookingConflictReason(existing, requested, turnaroundMinutes) !== false;

export type AvailabilityCheck = {
  available: boolean;
  /** Bookings that block the requested window — empty when available. */
  conflicts: ExistingBooking[];
  reason?: 'VEHICLE_NOT_RENTABLE' | ConflictReason;
  /**
   * When the blocking booking(s) end plus the turnaround buffer — the
   * earliest moment this vehicle could be re-let. Only set on a conflict
   * caused by a blocking booking (not for VEHICLE_NOT_RENTABLE).
   */
  blockedUntil?: Date;
};

/**
 * Is this specific vehicle free for the requested window?
 *
 * `existingBookings` may contain bookings for other vehicles; they are
 * filtered by `vehicleId` here so callers can pass one batch query's worth
 * of rows rather than querying per vehicle (which is what turns a fleet
 * search into an N+1).
 */
export const checkVehicleAvailability = (
  vehicle: CandidateVehicle,
  requested: BookingPeriod,
  existingBookings: ExistingBooking[],
  turnaroundMinutes = 0,
): AvailabilityCheck => {
  assertValidPeriod(requested);

  if (!isRentableStatus(vehicle.status)) {
    return { available: false, conflicts: [], reason: 'VEHICLE_NOT_RENTABLE' };
  }

  const conflicts = existingBookings
    .filter((booking) => booking.vehicleId === vehicle.id)
    .map((booking) => ({
      booking,
      reason: bookingConflictReason(booking, requested, turnaroundMinutes),
    }))
    .filter(
      (conflict): conflict is { booking: ExistingBooking; reason: ConflictReason } =>
        conflict.reason !== false,
    );

  if (conflicts.length === 0) {
    return { available: true, conflicts: [] };
  }

  // A genuine date overlap outranks a turnaround-only conflict, so the
  // reason a caller reports is the stronger of the two.
  const reason: ConflictReason = conflicts.some((c) => c.reason === 'ALREADY_BOOKED')
    ? 'ALREADY_BOOKED'
    : 'TURNAROUND';
  const blockedUntil = new Date(
    Math.max(...conflicts.map((c) => occupiedEndDate(c.booking, turnaroundMinutes).getTime())),
  );

  return {
    available: false,
    conflicts: conflicts.map((c) => c.booking),
    reason,
    blockedUntil,
  };
};

/** Narrow a candidate fleet to those free for the requested window. */
export const filterAvailableVehicles = <T extends CandidateVehicle>(
  vehicles: T[],
  requested: BookingPeriod,
  existingBookings: ExistingBooking[],
  turnaroundMinutes = 0,
): T[] =>
  vehicles.filter(
    (vehicle) =>
      checkVehicleAvailability(vehicle, requested, existingBookings, turnaroundMinutes).available,
  );

export type DayAvailability = {
  /** UTC calendar day, `YYYY-MM-DD`. */
  date: string;
  availableCount: number;
  totalCount: number;
};

/**
 * Per-day availability across a fleet — the data behind PRD §6.5's
 * "real-time availability calendar". Each day is evaluated as the window
 * `[day 00:00, next day 00:00)`, so a vehicle counts as unavailable on
 * every day its booking touches.
 */
export const buildAvailabilityCalendar = (
  vehicles: CandidateVehicle[],
  range: BookingPeriod,
  existingBookings: ExistingBooking[],
  turnaroundMinutes = 0,
): DayAvailability[] => {
  assertValidPeriod(range);

  const msPerDay = 24 * 60 * 60 * 1000;
  const firstDay = Date.UTC(
    range.startDate.getUTCFullYear(),
    range.startDate.getUTCMonth(),
    range.startDate.getUTCDate(),
  );
  const days: DayAvailability[] = [];

  for (let cursor = firstDay; cursor < range.endDate.getTime(); cursor += msPerDay) {
    const dayStart = new Date(cursor);
    const dayEnd = new Date(cursor + msPerDay);
    const availableCount = filterAvailableVehicles(
      vehicles,
      { startDate: dayStart, endDate: dayEnd },
      existingBookings,
      turnaroundMinutes,
    ).length;
    days.push({
      date: dayStart.toISOString().slice(0, 10),
      availableCount,
      totalCount: vehicles.length,
    });
  }

  return days;
};
