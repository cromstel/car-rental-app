import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { departmentSchema } from '@/types/branch';
import { paginationQuerySchema } from '@/types/common';

export const GET = async (request: NextRequest) => {
  await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  const searchParams = Object.fromEntries(request.nextUrl.searchParams);
  const { page, pageSize } = paginationQuerySchema.parse(searchParams);
  const { branchId } = searchParams;

  const where = branchId ? { branchId } : {};

  const [departments, total] = await Promise.all([
    prisma.departmentModel.findMany({
      where,
      include: { branch: true, manager: true, _count: { select: { staff: true } } },
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.departmentModel.count({ where }),
  ]);

  return NextResponse.json({ departments, total, page, pageSize });
};

export const POST = async (request: NextRequest) => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'BRANCH_MANAGER');
  const body = await request.json();
  const parsed = departmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Transaction to ensure branch exists and manager belongs to branch if specified
  const result = await prisma
    .$transaction(async (tx) => {
      const branch = await tx.branch.findUnique({ where: { id: parsed.data.branchId } });
      if (!branch) {
        throw new Error('BRANCH_NOT_FOUND');
      }

      if (parsed.data.managerId) {
        const manager = await tx.user.findUnique({ where: { id: parsed.data.managerId } });
        if (!manager || manager.branchId !== parsed.data.branchId) {
          throw new Error('INVALID_MANAGER_ASSIGNMENT');
        }
      }

      return tx.departmentModel.create({
        data: parsed.data,
        include: { branch: true, manager: true },
      });
    })
    .catch((err) => ({ error: err.message }));

  if ('error' in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ department: result }, { status: 201 });
};
