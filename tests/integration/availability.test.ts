import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

import { GET } from '@/app/api/availability/route';
import { prisma } from '@/lib/db/prisma';

// Mock the Prisma client before importing the route handler.
vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    vehicle: { findMany: vi.fn() },
    feeRule: { findMany: vi.fn() },
    taxRule: { findMany: vi.fn() },
    booking: { findMany: vi.fn() },
  },
}));

type MockVehicle = {
  id: string;
  branchId: string;
  status: string;
  dailyRateOverrideGhs: null;
  make: string;
  model: string;
  year: number;
  transmission: string;
  fuelType: string;
  seatingCapacity: number;
  photos: unknown[];
  vehicleTypeId: string;
  vehicleType: {
    id: string;
    name: string;
    baseDailyRateGhs: number;
    weekendMultiplier: number;
    holidayMultiplier: number;
    depositGhs: number;
    discountTiers: unknown[];
  };
  branch: { id: string; name: string };
};

type MockBooking = {
  id: string;
  vehicleId: string;
  startDate: Date;
  endDate: Date;
  status: string;
};

const mockVehicle = (overrides: Partial<MockVehicle> = {}): MockVehicle => ({
  id: 'v1',
  branchId: 'b1',
  status: 'AVAILABLE',
  dailyRateOverrideGhs: null,
  make: 'Toyota',
  model: 'Corolla',
  year: 2024,
  transmission: 'AUTO',
  fuelType: 'PETROL',
  seatingCapacity: 5,
  photos: [],
  vehicleTypeId: 'vt1',
  vehicleType: {
    id: 'vt1',
    name: 'Salon',
    baseDailyRateGhs: 200,
    weekendMultiplier: 1,
    holidayMultiplier: 1,
    depositGhs: 500,
    discountTiers: [],
  },
  branch: { id: 'b1', name: 'Accra' },
  ...overrides,
});

describe('GET /api/availability', () => {
  it('returns 400 when branchId is missing', async () => {
    const request = new NextRequest('http://localhost/api/availability');
    const response = await GET(request);
    expect(response.status).toBe(400);
  });

  it('returns 400 when date range is invalid (end before start)', async () => {
    const request = new NextRequest(
      'http://localhost/api/availability?branchId=b1&startDate=2026-09-10&endDate=2026-09-01',
    );
    const response = await GET(request);
    expect(response.status).toBe(400);
  });

  it('returns available vehicles with quotes when branch exists', async () => {
    (prisma.vehicle.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      mockVehicle(),
    ]);
    (prisma.feeRule.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (prisma.taxRule.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (prisma.booking.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

    const request = new NextRequest(
      'http://localhost/api/availability?branchId=b1&startDate=2026-09-05&endDate=2026-09-07',
    );
    const response = await GET(request);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.totalAvailable).toBe(1);
    expect(data.results).toHaveLength(1);
    expect(data.results[0].vehicle.make).toBe('Toyota');
    expect(data.results[0].quote).toBeDefined();
  });

  it('excludes vehicles with overlapping blocking bookings', async () => {
    (prisma.vehicle.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      mockVehicle(),
    ]);
    (prisma.feeRule.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (prisma.taxRule.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    (prisma.booking.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: 'bk1',
        vehicleId: 'v1',
        startDate: new Date('2026-09-05'),
        endDate: new Date('2026-09-08'),
        status: 'CONFIRMED',
      } satisfies MockBooking,
    ]);

    const request = new NextRequest(
      'http://localhost/api/availability?branchId=b1&startDate=2026-09-05&endDate=2026-09-07',
    );
    const response = await GET(request);
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.totalAvailable).toBe(0);
  });
});
