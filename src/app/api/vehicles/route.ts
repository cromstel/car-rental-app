import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { vehicleSchema, vehicleStatusSchema } from '@/types/vehicle';
import { paginationQuerySchema } from '@/types/common';

/**
 * Vehicle CRUD — PRD §6.3. Every handler independently re-checks the
 * session server-side (IMPLEMENT.md §12) rather than relying on the
 * admin/(dashboard) layout gate alone.
 *
 * Branch scoping (TODO-CHECKLIST.md §2 — "Staff/Branch Manager access is
 * scoped to their own branch"): a Staff/Branch Manager session is pinned to
 * their own `branchId` here regardless of what the client requested;
 * Fleet Manager/Finance Admin/Admin can filter by any branch or see all.
 */
const optionalStatusSchema = vehicleStatusSchema.optional();

export const GET = async (request: NextRequest) => {
  const user = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  const requestedBranchId = request.nextUrl.searchParams.get('branchId') ?? undefined;
  const requestedStatus = optionalStatusSchema.parse(
    request.nextUrl.searchParams.get('status') ?? undefined,
  );
  const vehicleTypeId = request.nextUrl.searchParams.get('vehicleTypeId') ?? undefined;

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  const branchId = branchScopedRoles.has(user.role)
    ? (user.branchId ?? undefined)
    : requestedBranchId;

  const where = {
    ...(branchId ? { branchId } : {}),
    ...(requestedStatus ? { status: requestedStatus } : {}),
    ...(vehicleTypeId ? { vehicleTypeId } : {}),
  };

  const [vehicles, total] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { branch: true, vehicleType: true },
    }),
    prisma.vehicle.count({ where }),
  ]);

  return NextResponse.json({ vehicles, total, page, pageSize });
};

export const POST = async (request: NextRequest) => {
  // Adding a vehicle to the fleet is a Fleet Manager/Admin action
  // (PRD §6.3, GUIDE.md §4 — "Go to Fleet → Add Vehicle").
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  const body = await request.json();
  const parsed = vehicleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const [plateInUse, vinInUse] = await Promise.all([
    prisma.vehicle.findUnique({ where: { plateNumber: parsed.data.plateNumber } }),
    prisma.vehicle.findUnique({ where: { vin: parsed.data.vin } }),
  ]);
  if (plateInUse) {
    return NextResponse.json(
      { error: `Plate number ${parsed.data.plateNumber} is already registered` },
      { status: 409 },
    );
  }
  if (vinInUse) {
    return NextResponse.json(
      { error: `VIN ${parsed.data.vin} is already registered` },
      {
        status: 409,
      },
    );
  }

  // New vehicles always start Available (GUIDE.md §4) — status isn't a
  // field on the create form, it's a system default.
  const vehicle = await prisma.vehicle.create({ data: { ...parsed.data, status: 'AVAILABLE' } });
  return NextResponse.json({ vehicle }, { status: 201 });
};
