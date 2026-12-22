import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { geofenceObjectSchema } from '@/types/geofence';

/**
 * Edit / deactivate a single geofence — Fleet Manager/Administrator only
 * (see route.ts). Deactivation is a status flip (`active: false`), never a
 * delete, matching Branch's convention — an inactive fence's breach
 * history (via Incident rows already created against it) stays meaningful.
 */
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
  const geofence = await prisma.geofence.findUniqueOrThrow({ where: { id } });
  return NextResponse.json({ geofence });
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = geofenceObjectSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { vertices, ...rest } = parsed.data;
  const geofence = await prisma.geofence.update({
    where: { id },
    data: { ...rest, ...(vertices !== undefined ? { vertices } : {}) },
  });
  return NextResponse.json({ geofence });
};
