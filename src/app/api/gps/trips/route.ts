import { NextResponse } from 'next/server';
import type { BookingStatus } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

const TRIP_STATUSES: BookingStatus[] = ['ACTIVE', 'COMPLETED'];

/**
 * Trip-history picker — PRD §6.8 "trip history log per rental". Lists
 * recent ACTIVE/COMPLETED bookings so staff can find one to inspect
 * without already knowing its ID; the actual summary lives at
 * GET /api/gps/trips/[bookingId].
 */
export const GET = async () => {
  const user = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  const where = {
    status: { in: TRIP_STATUSES },
    ...(branchScopedRoles.has(user.role)
      ? { vehicle: { branchId: user.branchId ?? '__none__' } }
      : {}),
  };

  const bookings = await prisma.booking.findMany({
    where,
    select: {
      id: true,
      startDate: true,
      endDate: true,
      status: true,
      customer: { select: { fullName: true } },
      vehicle: { select: { make: true, model: true, plateNumber: true } },
    },
    orderBy: { startDate: 'desc' },
    take: 50,
  });

  return NextResponse.json({ bookings });
};
