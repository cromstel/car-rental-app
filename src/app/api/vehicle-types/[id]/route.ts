import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { vehicleTypeSchema } from '@/types/vehicle';

/** Edit a single VehicleType — Fleet Manager/Admin only (PRD §6.3, §6.4). */
export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = vehicleTypeSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const vehicleType = await prisma.vehicleType.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ vehicleType });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const existing = await prisma.vehicleType.findUnique({
    where: { id },
    include: {
      vehicles: { select: { id: true }, take: 1 },
      discountTiers: { select: { id: true }, take: 1 },
    },
  });

  if (!existing) {
    return NextResponse.json({ error: 'Vehicle type not found' }, { status: 404 });
  }

  if (existing.vehicles.length > 0) {
    return NextResponse.json(
      { error: 'Cannot delete vehicle type that has associated vehicles.' },
      { status: 400 },
    );
  }

  await prisma.vehicleType.delete({ where: { id } });

  return NextResponse.json({ success: true, message: 'Vehicle type deleted successfully' });
};

export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  const { id } = await params;
  const vehicleType = await prisma.vehicleType.findUniqueOrThrow({
    where: { id },
    include: { discountTiers: true },
  });
  return NextResponse.json({ vehicleType });
};
