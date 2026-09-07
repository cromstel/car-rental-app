import { describe, expect, it } from 'vitest';
import { POINTS_PER_GHS, pointsForBooking } from '@/lib/loyalty';

/**
 * Loyalty earn rule (src/lib/loyalty). The RATE is a placeholder pending
 * CIT sign-off, so these assert the *properties* that must hold whatever
 * the rate turns out to be — never negative, never rounded up, nothing
 * earned on a zero-value booking — plus the current rate itself, so
 * changing it is a deliberate act that updates a test rather than a silent
 * change in what customers are owed.
 */
describe('pointsForBooking', () => {
  it('awards the documented rate (1 point per GHS 10)', () => {
    expect(POINTS_PER_GHS).toBe(0.1);
    expect(pointsForBooking(100)).toBe(10);
    expect(pointsForBooking(1000)).toBe(100);
  });

  it('floors partial points rather than rounding a fraction up into a free one', () => {
    expect(pointsForBooking(99)).toBe(9);
    expect(pointsForBooking(9)).toBe(0);
    expect(pointsForBooking(19.99)).toBe(1);
  });

  it('earns nothing on a zero-value booking', () => {
    expect(pointsForBooking(0)).toBe(0);
  });

  it('never returns negative points, even for a negative total', () => {
    // A negative total would mean a refund/adjustment — it must not silently
    // debit the customer's balance through the earn path.
    expect(pointsForBooking(-500)).toBe(0);
  });

  it('is defensive about non-finite input', () => {
    expect(pointsForBooking(Number.NaN)).toBe(0);
    expect(pointsForBooking(Number.POSITIVE_INFINITY)).toBe(0);
  });
});
