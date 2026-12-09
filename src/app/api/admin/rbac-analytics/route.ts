import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireStaffSession } from '@/lib/auth/require-staff-session';

/**
 * RBAC Analytics API — provides role-based analytics metrics across staff members,
 * role distribution, department workloads, branch performance, and authentication stats.
 */
export const GET = async (_request: NextRequest) => {
  try {
    const staff = await requireStaffSession();
    // Allow ADMIN, BRANCH_ADMIN, and FINANCE_ADMIN to view RBAC analytics
    if (!['ADMIN', 'BRANCH_ADMIN', 'FINANCE_ADMIN'].includes(staff.role)) {
      return NextResponse.json({ error: 'Unauthorized role for RBAC analytics' }, { status: 403 });
    }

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
      branchName: g.branchId ? branchMap.get(g.branchId) ?? 'Unknown Branch' : 'Fleet-wide / Unassigned',
      count: g._count._all,
    }));

    return NextResponse.json({
      summary: {
        totalStaff: totalStaffCount,
        activeStaff: activeStaffCount,
        inactiveStaff: totalStaffCount - activeStaffCount,
        mfaEnabledCount,
        mfaDisabledCount: totalStaffCount - mfaEnabledCount,
        mfaAdoptionPct: totalStaffCount > 0 ? Math.round((mfaEnabledCount / totalStaffCount) * 100) : 0,
      },
      roles,
      departments,
      branchDistribution,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch RBAC analytics' },
      { status: 500 }
    );
  }
};
