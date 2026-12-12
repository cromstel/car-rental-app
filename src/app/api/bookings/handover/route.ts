import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Handover worklist — PRD §6.10: bookings ready for a pickup or return
 * inspection. Branch-scoped the same way as GET /api/vehicles (TODO-
 * CHECKLIST.md §2) — a Staff/Branch Manager session only sees their own
 * branch's bookings; Fleet Manager/Admin see everything.
 *
 * "Ready for pickup" is every CONFIRMED booking (payment settled, nothing
 * inspected yet). "Ready for return" is every ACTIVE booking (already
 * picked up, not yet returned) — matching isPickupEligibleStatus/
 * isReturnEligibleStatus in lib/booking/inspection.ts.
 */
export const GET = async (request: NextRequest) => {
  const user = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  const requestedBranchId = request.nextUrl.searchParams.get('branchId') ?? undefined;
  const branchId = branchScopedRoles.has(user.role)
    ? (user.branchId ?? undefined)
    : requestedBranchId;

  const branchWhere = branchId ? { pickupBranchId: branchId } : {};

  const [readyForPickup, readyForReturn] = await Promise.all([
    prisma.booking.findMany({
      where: { status: 'CONFIRMED', ...branchWhere },
      orderBy: { startDate: 'asc' },
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        vehicle: {
          select: {
            id: true,
            make: true,
            model: true,
            plateNumber: true,
            mileage: true,
            fuelType: true,
            fuelTankCapacityLitres: true,
          },
        },
      },
    }),
    prisma.booking.findMany({
      where: { status: 'ACTIVE', ...branchWhere },
      orderBy: { endDate: 'asc' },
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        vehicle: {
          select: {
            id: true,
            make: true,
            model: true,
            plateNumber: true,
            mileage: true,
            fuelType: true,
            fuelTankCapacityLitres: true,
          },
        },
        // The PICKUP report is the fuel baseline the return is measured
        // against — the return dialog shows staff what the car was handed
        // over with, so the shortfall they see is a real comparison.
        inspectionReports: {
          where: { stage: 'PICKUP' },
          take: 1,
          select: { id: true, mileage: true, fuelLevel: true, fuelLitres: true },
        },
      },
    }),
  ]);

  return NextResponse.json({ readyForPickup, readyForReturn });
};
