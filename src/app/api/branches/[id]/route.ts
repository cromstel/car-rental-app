import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { branchSchema } from '@/types/branch';

/**
 * Edit / deactivate a single branch — Administrator only (PRD §6.2).
 * Deactivation is a status flip, never a delete — GUIDE.md §3: "mark it
 * inactive rather than deleting it — this preserves booking history."
 */
export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = branchSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const branch = await prisma.branch.update({ where: { id }, data: parsed.data });
  return NextResponse.json({ branch });
};

export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;
  const branch = await prisma.branch.findUniqueOrThrow({ where: { id } });
  return NextResponse.json({ branch });
};
