/**
 * Vehicle availability — PRD §6.5 ("Real-time availability calendar,
 * preventing double-booking").
 *
 * Deliberately pure / framework-free (no Prisma import) so it is genuinely
 * unit-testable per IMPLEMENT.md §8, the same way lib/pricing and lib/tax
 * are. The database layer hands it rows; it decides.
 *
 * THE OVERLAP RULE, stated once so every caller agrees: a rental occupies
 * the HALF-OPEN interval `[start, end)`. Two rentals conflict when
 * `aStart < bEnd && bStart < aEnd`. The consequence worth being explicit
 * about is that a rental ending at 10:00 does NOT conflict with one
 * starting at 10:00 — back-to-back bookings on the same vehicle are legal.
 * If CIT wants a turnaround gap for cleaning and inspection (PRD §6.10),
 * that is a deliberate business rule to add via `turnaroundMinutes` below,
 * not something to smuggle in by making the comparison inclusive.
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
 * Optional turnaround buffer: treats each existing booking as occupying
 * its window plus `turnaroundMinutes` afterwards, so a vehicle isn't
 * re-let before it can be cleaned and inspected. Defaults to 0 — CIT has
 * not specified one (PRD §6.10 describes the return inspection but sets no
 * duration), so the default preserves current behaviour and this exists so
 * the rule has one obvious home when they do.
 */
export const bookingBlocksPeriod = (
  existing: ExistingBooking,
  requested: BookingPeriod,
  turnaroundMinutes = 0,
): boolean => {
  if (!isBlockingStatus(existing.status)) return false;
  const occupied: BookingPeriod = {
    startDate: existing.startDate,
    endDate: new Date(existing.endDate.getTime() + turnaroundMinutes * 60 * 1000),
  };
  return periodsOverlap(occupied, requested);
};

export type AvailabilityCheck = {
  available: boolean;
  /** Bookings that block the requested window — empty when available. */
  conflicts: ExistingBooking[];
  reason?: 'VEHICLE_NOT_RENTABLE' | 'ALREADY_BOOKED';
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

  const conflicts = existingBookings.filter(
    (booking) =>
      booking.vehicleId === vehicle.id &&
      bookingBlocksPeriod(booking, requested, turnaroundMinutes),
  );

  return conflicts.length > 0
    ? { available: false, conflicts, reason: 'ALREADY_BOOKED' }
    : { available: true, conflicts: [] };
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
