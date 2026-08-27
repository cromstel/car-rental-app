import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { branchSchema } from '@/types/branch';
import { paginationQuerySchema } from '@/types/common';

/**
 * Branch CRUD — PRD §6.2. No hardcoded branch count anywhere
 * (TODO-CHECKLIST.md §2) — this is a plain paginated list/create, never an
 * enum of allowed branches. Every handler independently re-checks the
 * session server-side (IMPLEMENT.md §12) — the admin/(dashboard) layout
 * gate is not relied on alone.
 */
export const GET = async (request: NextRequest) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN');

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  const [branches, total] = await Promise.all([
    prisma.branch.findMany({
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.branch.count(),
  ]);

  return NextResponse.json({ branches, total, page, pageSize });
};

export const POST = async (request: NextRequest) => {
  // Branch creation is an Administrator-only action (PRD §6.2, §5;
  // GUIDE.md §3 — "To add a new branch (Administrator only)").
  await requireRole('ADMIN');

  const body = await request.json();
  const parsed = branchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const branch = await prisma.branch.create({ data: parsed.data });
  return NextResponse.json({ branch }, { status: 201 });
};
