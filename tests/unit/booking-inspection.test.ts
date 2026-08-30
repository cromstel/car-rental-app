import { describe, expect, it } from 'vitest';
import {
  buildReturnCondition,
  contractedRentalDays,
  hoursLateAt,
  isPickupEligibleStatus,
  isReturnEligibleStatus,
} from '@/lib/booking/inspection';

const at = (iso: string) => new Date(iso);
const START = at('2026-09-10T10:00:00Z');
const END = at('2026-09-13T10:00:00Z'); // 3-day rental

describe('isPickupEligibleStatus / isReturnEligibleStatus — PRD §6.10', () => {
  it('only CONFIRMED bookings can be picked up', () => {
    expect(isPickupEligibleStatus('CONFIRMED')).toBe(true);
    expect(isPickupEligibleStatus('PENDING')).toBe(false);
    expect(isPickupEligibleStatus('ACTIVE')).toBe(false);
    expect(isPickupEligibleStatus('COMPLETED')).toBe(false);
  });

  it('only ACTIVE bookings can be returned', () => {
    expect(isReturnEligibleStatus('ACTIVE')).toBe(true);
    expect(isReturnEligibleStatus('CONFIRMED')).toBe(false);
    expect(isReturnEligibleStatus('COMPLETED')).toBe(false);
  });
});

describe('contractedRentalDays', () => {
  it('counts whole days from the booked dates, not actual usage', () => {
    expect(contractedRentalDays(START, END)).toBe(3);
  });

  it('rounds a partial day up, matching how the daily rate rounds', () => {
    expect(contractedRentalDays(START, at('2026-09-11T22:00:00Z'))).toBe(2);
  });

  it('floors at 1 day even for a same-day rental', () => {
    expect(contractedRentalDays(START, at('2026-09-10T14:00:00Z'))).toBe(1);
  });
});

describe('hoursLateAt', () => {
  it('is zero for an on-time return', () => {
    expect(hoursLateAt(END, END)).toBe(0);
  });

  it('is zero for an early return, never negative', () => {
    expect(hoursLateAt(END, at('2026-09-13T08:00:00Z'))).toBe(0);
  });

  it('counts hours past the scheduled return', () => {
    expect(hoursLateAt(END, at('2026-09-13T12:30:00Z'))).toBe(2.5);
  });
});

describe('buildReturnCondition', () => {
  it('derives kmDriven from pickup vs return mileage', () => {
    const condition = buildReturnCondition({
      startDate: START,
      endDate: END,
      returnedAt: END,
      pickupMileage: 10000,
      returnMileage: 10450,
      needsCleaning: false,
      fuelShortfallLitres: 0,
    });
    expect(condition.kmDriven).toBe(450);
    expect(condition.rentalDays).toBe(3);
    expect(condition.hoursLate).toBe(0);
  });

  it('carries needsCleaning and fuelShortfallLitres straight through', () => {
    const condition = buildReturnCondition({
      startDate: START,
      endDate: END,
      returnedAt: END,
      pickupMileage: 10000,
      returnMileage: 10000,
      needsCleaning: true,
      fuelShortfallLitres: 8,
    });
    expect(condition.needsCleaning).toBe(true);
    expect(condition.fuelShortfallLitres).toBe(8);
  });

  it('rejects a return mileage lower than the pickup mileage', () => {
    expect(() =>
      buildReturnCondition({
        startDate: START,
        endDate: END,
        returnedAt: END,
        pickupMileage: 10000,
        returnMileage: 9990,
        needsCleaning: false,
        fuelShortfallLitres: 0,
      }),
    ).toThrow('Return mileage cannot be less than the pickup mileage');
  });

  it('computes hoursLate for a late return alongside kmDriven', () => {
    const condition = buildReturnCondition({
      startDate: START,
      endDate: END,
      returnedAt: at('2026-09-13T15:00:00Z'),
      pickupMileage: 10000,
      returnMileage: 10200,
      needsCleaning: false,
      fuelShortfallLitres: 0,
    });
    expect(condition.hoursLate).toBe(5);
    expect(condition.kmDriven).toBe(200);
  });
});
