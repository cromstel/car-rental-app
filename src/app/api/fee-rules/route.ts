import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Extra-fee configuration — PRD §6.4. Readable by any staff session (a
 * Branch Manager settling a return needs to see the mileage allowance and
 * cleaning fee); writes are Finance/Billing Admin only, in [id]/route.ts.
 *
 * Rows are created by the seed script, not by this API — the fee *types*
 * are the ones PRD §6.4 names, so there's no "add an arbitrary fee" path
 * here the way there is for tax rules (where a genuinely new statutory
 * levy is a real possibility). Adding a new fee type is a schema-level
 * decision about what the pricing calculator knows how to apply.
 */
export const GET = async () => {
  await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const feeRules = await prisma.feeRule.findMany({
    orderBy: { code: 'asc' },
    include: { updatedBy: { select: { id: true, fullName: true } } },
  });

  return NextResponse.json({ feeRules });
};
