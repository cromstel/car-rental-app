import { describe, expect, it } from 'vitest';
import {
  bookingBlocksPeriod,
  buildAvailabilityCalendar,
  checkVehicleAvailability,
  filterAvailableVehicles,
  isBlockingStatus,
  periodsOverlap,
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
