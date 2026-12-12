import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { geofenceSchema } from '@/types/geofence';
import { paginationQuerySchema } from '@/types/common';

/**
 * Geofence CRUD — PRD §6.8. Every handler independently re-checks the
 * session server-side (IMPLEMENT.md §12) rather than relying on the
 * admin/(dashboard) layout gate alone.
 *
 * Read access matches Vehicle's roster (branch-scoped staff can see the
 * fences that apply to them); write access is restricted to Fleet
 * Manager/Administrator, the same pair TODO-CHECKLIST.md §8 restricts
 * Start Prevent to — defining or moving a permitted operating area is a
 * fleet-safety decision, not a day-to-day branch action.
 */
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

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  // A branch-scoped viewer sees fleet-wide fences (branchId null) plus
  // whatever's scoped to their own branch — never another branch's.
  const where = branchScopedRoles.has(user.role)
    ? { OR: [{ branchId: null }, { branchId: user.branchId ?? '__none__' }] }
    : {};

  const [geofences, total] = await Promise.all([
    prisma.geofence.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.geofence.count({ where }),
  ]);

  return NextResponse.json({ geofences, total, page, pageSize });
};

export const POST = async (request: NextRequest) => {
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  const body = await request.json();
  const parsed = geofenceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { vertices, ...rest } = parsed.data;
  const geofence = await prisma.geofence.create({
    data: { ...rest, vertices: vertices ?? undefined },
  });
  return NextResponse.json({ geofence }, { status: 201 });
};
