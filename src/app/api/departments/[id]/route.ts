/* eslint-disable no-underscore-dangle */
import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { departmentSchema } from '@/types/branch';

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
  const department = await prisma.departmentModel.findUnique({
    where: { id },
    include: { branch: true, manager: true, staff: true },
  });
  if (!department) {
    return NextResponse.json({ error: 'Department not found' }, { status: 404 });
  }
  return NextResponse.json({ department });
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'BRANCH_MANAGER');
  const { id } = await params;
  const body = await request.json();
  const parsed = departmentSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await prisma
    .$transaction(async (tx) => {
      const existing = await tx.departmentModel.findUnique({ where: { id } });
      if (!existing) throw new Error('DEPARTMENT_NOT_FOUND');

      const targetBranchId = parsed.data.branchId || existing.branchId;
      if (parsed.data.managerId) {
        const manager = await tx.user.findUnique({ where: { id: parsed.data.managerId } });
        if (!manager || manager.branchId !== targetBranchId) {
          throw new Error('INVALID_MANAGER_ASSIGNMENT');
        }
      }

      return tx.departmentModel.update({
        where: { id },
        data: parsed.data,
        include: { branch: true, manager: true },
      });
    })
    .catch((err) => ({ error: err.message }));

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ department: result });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const result = await prisma
    .$transaction(async (tx) => {
      const dept = await tx.departmentModel.findUnique({
        where: { id },
        include: { _count: { select: { staff: true } } },
      });
      if (!dept) throw new Error('DEPARTMENT_NOT_FOUND');
      if (dept._count.staff > 0) {
        throw new Error('DEPARTMENT_HAS_ACTIVE_STAFF');
      }
      return tx.departmentModel.delete({ where: { id } });
    })
    .catch((err) => ({ error: err.message }));

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ success: true });
};
