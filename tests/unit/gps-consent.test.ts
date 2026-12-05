import { describe, expect, it } from 'vitest';
import { createBookingSchema } from '@/types/booking';

describe('Act 843 GPS tracking consent validation', () => {
  const validBaseInput = {
    vehicleId: 'veh_123',
    pickupBranchId: 'branch_accra',
    dropoffBranchId: 'branch_accra',
    startDate: '2026-06-01T10:00:00Z',
    endDate: '2026-06-05T10:00:00Z',
    paymentMethod: 'CARD',
    pointsToRedeem: 0,
  };

  it('rejects a booking request when gpsTrackingConsent is omitted (missing field)', () => {
    const result = createBookingSchema.safeParse(validBaseInput);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find((i) => i.path.includes('gpsTrackingConsent'));
      expect(issue).toBeDefined();
      expect(issue?.message).toContain('GPS tracking');
    }
  });

  it('accepts a booking request when gpsTrackingConsent is explicitly true', () => {
    const result = createBookingSchema.safeParse({
      ...validBaseInput,
      gpsTrackingConsent: true,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.gpsTrackingConsent).toBe(true);
    }
  });

  it('accepts a booking request when gpsTrackingConsent is explicitly false (declined)', () => {
    const result = createBookingSchema.safeParse({
      ...validBaseInput,
      gpsTrackingConsent: false,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.gpsTrackingConsent).toBe(false);
    }
  });
});
