import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireApiRole } from '@/lib/auth/api-staff-session';
import { handleApiError } from '@/lib/api-error';

/* eslint-disable no-underscore-dangle */

/**
 * RBAC Analytics API — provides role-based analytics metrics across staff members,
 * role distribution, department workloads, branch performance, and authentication stats.
 */
export const GET = async (request: NextRequest) => {
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  try {
    await requireApiRole(
      'GLOBAL_SUPER_ADMIN',
      'BRANCH_ADMIN',
      'FINANCE_ADMIN',
      'STAFF',
      'BRANCH_MANAGER',
      'FLEET_MANAGER',
    );

    const [
      totalStaffCount,
      activeStaffCount,
      roleGroups,
      departmentGroups,
      branchGroups,
      mfaEnabledCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { active: true } }),
      prisma.user.groupBy({
        by: ['role'],
        _count: { _all: true },
      }),
      prisma.user.groupBy({
        by: ['department'],
        _count: { _all: true },
      }),
      prisma.user.groupBy({
        by: ['branchId'],
        _count: { _all: true },
      }),
      prisma.user.count({ where: { mfaEnabled: true } }),
    ]);

    const branches = await prisma.branch.findMany({ select: { id: true, name: true } });
    const branchMap = new Map(branches.map((b) => [b.id, b.name]));

    const roles = roleGroups.map((g) => ({
      role: g.role,
      count: g._count._all,
    }));

    const departments = departmentGroups.map((g) => ({
      department: g.department,
      count: g._count._all,
    }));

    const branchDistribution = branchGroups.map((g) => ({
      branchId: g.branchId,
      branchName: g.branchId
        ? (branchMap.get(g.branchId) ?? 'Unknown Branch')
        : 'Fleet-wide / Unassigned',
      count: g._count._all,
    }));

    return NextResponse.json(
      {
        summary: {
          totalStaff: totalStaffCount,
          activeStaff: activeStaffCount,
          inactiveStaff: totalStaffCount - activeStaffCount,
          mfaEnabledCount,
          mfaDisabledCount: totalStaffCount - mfaEnabledCount,
          mfaAdoptionPct:
            totalStaffCount > 0 ? Math.round((mfaEnabledCount / totalStaffCount) * 100) : 0,
        },
        roles,
        departments,
        branchDistribution,
      },
      { headers: { 'x-request-id': requestId } },
    );
  } catch (error) {
    return handleApiError(error, requestId);
  }
};
