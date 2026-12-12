import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireApiRole } from '@/lib/auth/api-staff-session';
import { handleApiError } from '@/lib/api-error';
import { ErrorCode } from '@/lib/errors';

/**
 * Staff booking detail API — allows staff/admin to preview any booking
 * with full customer details, vehicle, branch names, inspection reports, and payments.
 */
export const GET = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    const staff = await requireApiRole(
      'STAFF',
      'BRANCH_MANAGER',
      'FLEET_MANAGER',
      'FINANCE_ADMIN',
      'GLOBAL_SUPER_ADMIN',
      'BRANCH_ADMIN',
      'CUSTOMER_SUPPORT',
    );

    const { id } = await params;

    // Apply branch scoping for STAFF and BRANCH_MANAGER
    const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
    const branchScope = branchScopedRoles.has(staff.role) && staff.branchId
      ? { pickupBranchId: staff.branchId }
      : {};

    const booking = await prisma.booking.findFirst({
      where: {
        id,
        ...branchScope,
      },
      include: {
        customer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            accountType: true,
            verificationStatus: true,
            blacklisted: true,
          },
        },
        vehicle: {
          include: {
            vehicleType: true,
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            status: true,
            method: true,
            amountGhs: true,
            createdAt: true,
          },
        },
        inspectionReports: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!booking) {
      return NextResponse.json(
        {
          code: ErrorCode.BOOKING_NOT_FOUND,
          message: 'Booking not found or not accessible within your branch scope',
          statusCode: 404,
          requestId,
        },
        { status: 404 },
      );
    }

    // Resolve branch names
    const branches = await prisma.branch.findMany({
      where: { id: { in: [booking.pickupBranchId, booking.dropoffBranchId] } },
      select: { id: true, name: true, city: true, ghanaPostGpsCode: true },
    });
    const branchById = new Map(branches.map((b) => [b.id, b]));

    return NextResponse.json(
      {
        data: {
          ...booking,
          pickupBranch: branchById.get(booking.pickupBranchId) ?? null,
          dropoffBranch: branchById.get(booking.dropoffBranchId) ?? null,
        },
        requestId,
      },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
};
