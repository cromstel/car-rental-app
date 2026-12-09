import { describe, expect, it } from 'vitest';
import {
  bookingBlocksPeriod,
  bookingConflictReason,
  buildAvailabilityCalendar,
  checkVehicleAvailability,
  filterAvailableVehicles,
  isBlockingStatus,
  periodsOverlap,
  resolveTurnaroundMinutes,
  TURNAROUND_MINUTES,
  TURNAROUND_MINUTES_ENV_VAR,
  type ExistingBooking,
} from '@/lib/booking/availability';

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const period = (start: string, end: string) => ({ startDate: utc(start), endDate: utc(end) });

const booking = (
  id: string,
  vehicleId: string,
  start: string,
  end: string,
  status = 'CONFIRMED',
): ExistingBooking => ({ id, vehicleId, startDate: utc(start), endDate: utc(end), status });

const AVAILABLE_CAR = { id: 'car-1', status: 'AVAILABLE' };

describe('periodsOverlap', () => {
  it('detects a straightforward overlap', () => {
    expect(
      periodsOverlap(period('2026-09-07', '2026-09-10'), period('2026-09-09', '2026-09-12')),
    ).toBe(true);
  });

  it('treats intervals as half-open, so back-to-back rentals do not conflict', () => {
    // One returns on the 10th, the next collects on the 10th. This is the
    // single most consequential line in the module: an inclusive comparison
    // here would silently halve fleet utilisation.
    expect(
      periodsOverlap(period('2026-09-07', '2026-09-10'), period('2026-09-10', '2026-09-12')),
    ).toBe(false);
  });

  it('detects full containment in both directions', () => {
    expect(
      periodsOverlap(period('2026-09-07', '2026-09-20'), period('2026-09-09', '2026-09-11')),
    ).toBe(true);
    expect(
      periodsOverlap(period('2026-09-09', '2026-09-11'), period('2026-09-07', '2026-09-20')),
    ).toBe(true);
  });

  it('returns false for entirely separate windows', () => {
    expect(
      periodsOverlap(period('2026-09-01', '2026-09-05'), period('2026-09-10', '2026-09-12')),
    ).toBe(false);
  });
});

describe('isBlockingStatus', () => {
  it('holds the vehicle for pending, confirmed and active rentals', () => {
    expect(['PENDING', 'CONFIRMED', 'ACTIVE'].every(isBlockingStatus)).toBe(true);
  });

  it('releases the vehicle for cancelled, completed and no-show rentals', () => {
    // PRD §6.7 requires a no-show to auto-release the vehicle; if NO_SHOW
    // were treated as blocking, that requirement could never be satisfied.
    expect(['CANCELLED', 'COMPLETED', 'NO_SHOW'].some(isBlockingStatus)).toBe(false);
  });
});

describe('bookingBlocksPeriod', () => {
  it('ignores a cancelled booking that would otherwise overlap', () => {
    const cancelled = booking('b1', 'car-1', '2026-09-07', '2026-09-12', 'CANCELLED');
    expect(bookingBlocksPeriod(cancelled, period('2026-09-08', '2026-09-10'))).toBe(false);
  });

  it('applies a turnaround buffer when one is configured', () => {
    const earlier = booking('b1', 'car-1', '2026-09-07', '2026-09-10');
    // Same-instant handover is fine with no buffer…
    expect(bookingBlocksPeriod(earlier, period('2026-09-10', '2026-09-12'), 0)).toBe(false);
    // …but not if the vehicle needs 3 hours to be cleaned and inspected.
    expect(bookingBlocksPeriod(earlier, period('2026-09-10', '2026-09-12'), 180)).toBe(true);
  });
});

describe('turnaround buffer', () => {
  // The buffer is CIT's decision and defaults to 0 — see the module header
  // and TODO-CHECKLIST.md §16 "also outstanding" item 5. These tests pin
  // BOTH behaviours: the default (back-to-back allowed) and what happens
  // once a duration is configured.
  const existing = booking('b1', 'car-1', '2026-09-07', '2026-09-10');

  it('defaults to zero, so a back-to-back booking is allowed', () => {
    // The documented default — CIT has not set a duration, so a vehicle can
    // be re-let the instant it is returned.
    expect(TURNAROUND_MINUTES).toBe(0);
    expect(resolveTurnaroundMinutes({})).toBe(0);
    expect(bookingBlocksPeriod(existing, period('2026-09-10', '2026-09-12'), 0)).toBe(false);
  });

  it('blocks a back-to-back booking when a non-zero buffer is configured', () => {
    const next = period('2026-09-10', '2026-09-12');
    expect(bookingBlocksPeriod(existing, next, 0)).toBe(false);
    expect(bookingBlocksPeriod(existing, next, 60)).toBe(true);
    expect(bookingBlocksPeriod(existing, next, 180)).toBe(true);
  });

  it('applies the buffer AFTER the booking ends, not before it starts', () => {
    // The buffer extends the END of the occupied window. A request that
    // starts BEFORE the existing booking is unaffected by the buffer — it
    // conflicts on the booking's own dates, not on the buffer.
    const before = period('2026-09-05', '2026-09-08');
    expect(bookingBlocksPeriod(existing, before, 180)).toBe(true);
    expect(bookingConflictReason(existing, before, 180)).toBe('ALREADY_BOOKED');
  });

  it('blocks a request starting during the buffer window', () => {
    // The existing booking ends at 2026-09-10T00:00Z. With a 3-hour
    // buffer the vehicle is occupied until 03:00, so a collection at 01:00
    // conflicts…
    const duringBuffer = {
      startDate: new Date('2026-09-10T01:00:00Z'),
      endDate: new Date('2026-09-12T00:00:00Z'),
    };
    expect(bookingBlocksPeriod(existing, duringBuffer, 180)).toBe(true);
    // …and it is a TURNAROUND conflict, not a true overlap of the rental.
    expect(bookingConflictReason(existing, duringBuffer, 180)).toBe('TURNAROUND');
  });

  it('allows a request starting after the buffer window', () => {
    // Collection at 04:00 — the 3-hour buffer (ending 03:00) is over.
    const afterBuffer = {
      startDate: new Date('2026-09-10T04:00:00Z'),
      endDate: new Date('2026-09-12T00:00:00Z'),
    };
    expect(bookingBlocksPeriod(existing, afterBuffer, 180)).toBe(false);
    expect(bookingConflictReason(existing, afterBuffer, 180)).toBe(false);
  });

  it('reports TURNAROUND rather than ALREADY_BOOKED for a buffer-only conflict', () => {
    const duringBuffer = {
      startDate: new Date('2026-09-10T01:00:00Z'),
      endDate: new Date('2026-09-12T00:00:00Z'),
    };
    // With no buffer the same request is simply free.
    expect(bookingConflictReason(existing, duringBuffer, 0)).toBe(false);
    // A true overlap stays ALREADY_BOOKED even with a buffer configured.
    expect(bookingConflictReason(existing, period('2026-09-09', '2026-09-11'), 180)).toBe(
      'ALREADY_BOOKED',
    );
  });

  it('excludes a buffer-only conflict from the available fleet', () => {
    const fleet = [{ id: 'car-1', status: 'AVAILABLE' }];
    const duringBuffer = {
      startDate: new Date('2026-09-10T01:00:00Z'),
      endDate: new Date('2026-09-12T00:00:00Z'),
    };
    expect(filterAvailableVehicles(fleet, duringBuffer, [existing], 0)).toHaveLength(1);
    expect(filterAvailableVehicles(fleet, duringBuffer, [existing], 180)).toHaveLength(0);
  });

  it('reports the turnaround reason and the blocked-until time to the caller', () => {
    const duringBuffer = {
      startDate: new Date('2026-09-10T01:00:00Z'),
      endDate: new Date('2026-09-12T00:00:00Z'),
    };
    const result = checkVehicleAvailability(AVAILABLE_CAR, duringBuffer, [existing], 180);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('TURNAROUND');
    // The vehicle is back in the fleet when the buffer expires.
    expect(result.blockedUntil?.toISOString()).toBe('2026-09-10T03:00:00.000Z');
  });
});

describe('resolveTurnaroundMinutes', () => {
  it('reads the configured duration from the environment', () => {
    expect(resolveTurnaroundMinutes({ [TURNAROUND_MINUTES_ENV_VAR]: '120' })).toBe(120);
    expect(TURNAROUND_MINUTES_ENV_VAR).toBe('BOOKING_TURNAROUND_MINUTES');
  });

  it('falls back to the default of 0 when unset or blank', () => {
    expect(resolveTurnaroundMinutes({})).toBe(0);
    expect(resolveTurnaroundMinutes({ [TURNAROUND_MINUTES_ENV_VAR]: '' })).toBe(0);
    expect(resolveTurnaroundMinutes({ [TURNAROUND_MINUTES_ENV_VAR]: '   ' })).toBe(0);
  });

  it('falls back to the default of 0 for an invalid value', () => {
    // A malformed config must not take the booking endpoint down; the safe
    // fallback is the documented default. Suppress process warnings during these calls.
    const originalEmitWarning = process.emitWarning;
    process.emitWarning = () => {};
    try {
      expect(resolveTurnaroundMinutes({ [TURNAROUND_MINUTES_ENV_VAR]: 'soon' })).toBe(0);
      expect(resolveTurnaroundMinutes({ [TURNAROUND_MINUTES_ENV_VAR]: '-30' })).toBe(0);
      expect(resolveTurnaroundMinutes({ [TURNAROUND_MINUTES_ENV_VAR]: '1.5' })).toBe(0);
    } finally {
      process.emitWarning = originalEmitWarning;
    }
  });
});

describe('checkVehicleAvailability', () => {
  it('reports an available vehicle with no conflicts', () => {
    const result = checkVehicleAvailability(AVAILABLE_CAR, period('2026-09-07', '2026-09-10'), []);
    expect(result).toEqual({ available: true, conflicts: [] });
  });

  it('refuses a vehicle that is not in AVAILABLE status', () => {
    const result = checkVehicleAvailability(
      { id: 'car-1', status: 'MAINTENANCE' },
      period('2026-09-07', '2026-09-10'),
      [],
    );
    expect(result.available).toBe(false);
    expect(result.reason).toBe('VEHICLE_NOT_RENTABLE');
  });

  it('returns the conflicting bookings so the caller can explain the refusal', () => {
    const conflict = booking('b1', 'car-1', '2026-09-09', '2026-09-12');
    const result = checkVehicleAvailability(AVAILABLE_CAR, period('2026-09-07', '2026-09-10'), [
      conflict,
    ]);
    expect(result.available).toBe(false);
    expect(result.reason).toBe('ALREADY_BOOKED');
    expect(result.conflicts.map((c) => c.id)).toEqual(['b1']);
  });

  it('ignores bookings belonging to a different vehicle', () => {
    const otherCar = booking('b1', 'car-2', '2026-09-07', '2026-09-12');
    expect(
      checkVehicleAvailability(AVAILABLE_CAR, period('2026-09-07', '2026-09-10'), [otherCar])
        .available,
    ).toBe(true);
  });

  it('rejects an invalid window rather than reporting nothing available', () => {
    // "No vehicles" and "your dates are backwards" must not look identical.
    expect(() =>
      checkVehicleAvailability(AVAILABLE_CAR, period('2026-09-10', '2026-09-07'), []),
    ).toThrow();
    expect(() =>
      checkVehicleAvailability(AVAILABLE_CAR, period('2026-09-07', '2026-09-07'), []),
    ).toThrow();
  });
});

describe('filterAvailableVehicles', () => {
  const fleet = [
    { id: 'car-1', status: 'AVAILABLE' },
    { id: 'car-2', status: 'AVAILABLE' },
    { id: 'car-3', status: 'MAINTENANCE' },
  ];

  it('returns only rentable, unbooked vehicles', () => {
    const bookings = [booking('b1', 'car-1', '2026-09-08', '2026-09-11')];
    const available = filterAvailableVehicles(fleet, period('2026-09-07', '2026-09-10'), bookings);
    expect(available.map((v) => v.id)).toEqual(['car-2']);
  });

  it('returns the whole rentable fleet when nothing is booked', () => {
    expect(
      filterAvailableVehicles(fleet, period('2026-09-07', '2026-09-10'), []).map((v) => v.id),
    ).toEqual(['car-1', 'car-2']);
  });
});

describe('buildAvailabilityCalendar', () => {
  it('reports per-day counts across the requested range', () => {
    const fleet = [
      { id: 'car-1', status: 'AVAILABLE' },
      { id: 'car-2', status: 'AVAILABLE' },
    ];
    // car-1 is out on the 8th and 9th only.
    const bookings = [booking('b1', 'car-1', '2026-09-08', '2026-09-10')];
    const calendar = buildAvailabilityCalendar(fleet, period('2026-09-07', '2026-09-11'), bookings);

    expect(calendar.map((d) => `${d.date}:${d.availableCount}/${d.totalCount}`)).toEqual([
      '2026-09-07:2/2',
      '2026-09-08:1/2',
      '2026-09-09:1/2',
      '2026-09-10:2/2', // returned on the 10th, so free again that day
    ]);
  });

  it('excludes vehicles that are out of service for the whole range', () => {
    const calendar = buildAvailabilityCalendar(
      [{ id: 'car-1', status: 'OUT_OF_SERVICE' }],
      period('2026-09-07', '2026-09-09'),
      [],
    );
    expect(calendar.every((d) => d.availableCount === 0)).toBe(true);
  });
});
