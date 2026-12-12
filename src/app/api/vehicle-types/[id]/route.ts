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

export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;
  const vehicleType = await prisma.vehicleType.findUniqueOrThrow({
    where: { id },
    include: { discountTiers: true },
  });
  return NextResponse.json({ vehicleType });
};
