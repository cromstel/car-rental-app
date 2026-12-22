/* eslint-disable no-underscore-dangle */
import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { branchSchema } from '@/types/branch';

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

  const result = await prisma
    .$transaction(async (tx) => {
      const existing = await tx.branch.findUnique({ where: { id } });
      if (!existing) throw new Error('BRANCH_NOT_FOUND');

      if (parsed.data.managerId) {
        const manager = await tx.user.findUnique({ where: { id: parsed.data.managerId } });
        if (!manager || manager.branchId !== id) {
          throw new Error('INVALID_MANAGER_ASSIGNMENT: Branch manager must belong to this branch');
        }
      }

      return tx.branch.update({
        where: { id },
        data: parsed.data,
        include: { manager: true, departments: true },
      });
    })
    .catch((err) => ({ error: err.message }));

  if ('error' in result) {
    const statusCode = result.error === 'BRANCH_NOT_FOUND' ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status: statusCode });
  }

  return NextResponse.json({ branch: result });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const result = await prisma
    .$transaction(async (tx) => {
      const existing = await tx.branch.findUnique({
        where: { id },
        include: {
          _count: {
            select: { staff: true, vehicles: true, departments: true },
          },
        },
      });

      if (!existing) {
        throw new Error('BRANCH_NOT_FOUND');
      }

      if (
        existing._count.staff > 0 ||
        existing._count.vehicles > 0 ||
        existing._count.departments > 0
      ) {
        throw new Error('Cannot delete branch with active staff, vehicles, or departments.');
      }

      return tx.branch.delete({
        where: { id },
      });
    })
    .catch((err) => ({ error: err.message }));

  if ('error' in result) {
    const statusCode = result.error === 'BRANCH_NOT_FOUND' ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status: statusCode });
  }

  return NextResponse.json({ success: true, message: 'Branch deleted successfully' });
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
  const branch = await prisma.branch.findUnique({
    where: { id },
    include: {
      manager: true,
      departments: { include: { manager: true, _count: { select: { staff: true } } } },
      staff: true,
    },
  });
  if (!branch) {
    return NextResponse.json({ error: 'Branch not found' }, { status: 404 });
  }
  return NextResponse.json({ branch });
};
