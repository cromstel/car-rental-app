import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { maintenanceLogSchema } from '@/types/vehicle';

/** Maintenance/service history log — PRD §6.3. Logging a service is a Fleet
 * Manager/Admin action; anyone with fleet visibility can read the history. */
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
  const maintenanceLogs = await prisma.maintenanceLog.findMany({
    where: { vehicleId: id },
    orderBy: { performedAt: 'desc' },
  });
  return NextResponse.json({ maintenanceLogs });
};

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = maintenanceLogSchema.safeParse({ ...body, vehicleId: id });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { vehicleId, ...data } = parsed.data;
  const maintenanceLog = await prisma.maintenanceLog.create({
    data: { ...data, vehicle: { connect: { id: vehicleId } } },
  });
  return NextResponse.json({ maintenanceLog }, { status: 201 });
};
