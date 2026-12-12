import { NextResponse, type NextRequest } from 'next/server';
import type { BookingStatus } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

const BOOKING_STATUSES: BookingStatus[] = [
  'PENDING',
  'CONFIRMED',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
];
const isBookingStatus = (value: string | undefined): value is BookingStatus =>
  value !== undefined && (BOOKING_STATUSES as string[]).includes(value);

/**
 * Bookings calendar — PRD §6.14: "Bookings calendar (branch, vehicle,
 * status)." Branch-scoped the same way as GET /api/vehicles and GET
 * /api/bookings/handover (TODO-CHECKLIST.md §2) — a Staff/Branch Manager
 * session only sees their own branch's bookings; Fleet Manager/Admin see
 * everything, or can filter to any one branch.
 *
 * `from`/`to` bound the query to a visible window (a full unbounded
 * booking history is what GET /api/customers/[id] is for) — defaults to
 * 30 days back / 60 days forward, covering the typical calendar view.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export const GET = async (request: NextRequest) => {
  const user = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  const requestedBranchId = request.nextUrl.searchParams.get('branchId') ?? undefined;
  const branchId = branchScopedRoles.has(user.role)
    ? (user.branchId ?? undefined)
    : requestedBranchId;

  const statusParam = request.nextUrl.searchParams.get('status') ?? undefined;
  const statusFilter = isBookingStatus(statusParam) ? statusParam : undefined;
  const vehicleId = request.nextUrl.searchParams.get('vehicleId') ?? undefined;

  const fromParam = request.nextUrl.searchParams.get('from');
  const toParam = request.nextUrl.searchParams.get('to');
  const from = fromParam ? new Date(fromParam) : new Date(Date.now() - 30 * DAY_MS);
  const to = toParam ? new Date(toParam) : new Date(Date.now() + 60 * DAY_MS);

  const bookings = await prisma.booking.findMany({
    where: {
      ...(branchId ? { pickupBranchId: branchId } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(vehicleId ? { vehicleId } : {}),
      startDate: { lte: to },
      endDate: { gte: from },
    },
    orderBy: { startDate: 'asc' },
    include: {
      customer: { select: { id: true, fullName: true, phone: true } },
      vehicle: { select: { id: true, make: true, model: true, plateNumber: true } },
    },
  });

  return NextResponse.json({ bookings, from, to });
};
