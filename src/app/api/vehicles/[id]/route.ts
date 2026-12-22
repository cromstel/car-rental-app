import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { vehicleSchema } from '@/types/vehicle';

/**
 * Edit a vehicle, including its status (Available/Booked/Maintenance/Out of
 * Service — GUIDE.md §4: "update this whenever a vehicle goes in for
 * service so it disappears from customer search automatically"). Fleet
 * Manager/Admin only, matching creation (PRD §6.3).
 */
export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = vehicleSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const vehicle = await prisma.vehicle.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ vehicle });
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
  const vehicle = await prisma.vehicle.findUniqueOrThrow({
    where: { id },
    include: {
      branch: true,
      vehicleType: true,
      maintenanceLogs: { orderBy: { performedAt: 'desc' } },
    },
  });
  return NextResponse.json({ vehicle });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  await prisma.vehicle.delete({ where: { id } });
  return NextResponse.json({ success: true });
};
