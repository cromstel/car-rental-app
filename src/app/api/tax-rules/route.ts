import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { taxRuleCreateSchema } from '@/types/tax';

/**
 * Tax rule configuration — PRD §6.4a, IMPLEMENT.md §14. Restricted to
 * Finance/Billing Admin (and Administrator, who can add a brand-new
 * tax/levy per GUIDE.md §5's last point). Every handler re-checks the
 * session server-side (IMPLEMENT.md §12) — the dashboard layout gate is
 * never the only check.
 *
 * NOTE ON READ ACCESS: the rule list is readable by any staff session, not
 * just Finance — a Branch Manager explaining a customer's invoice needs to
 * see whether VAT is being charged. Only writes are role-restricted.
 */
export const GET = async () => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  const taxRules = await prisma.taxRule.findMany({
    orderBy: { name: 'asc' },
    include: { declaredBy: { select: { id: true, fullName: true } } },
  });

  return NextResponse.json({ taxRules });
};

export const POST = async (request: NextRequest) => {
  // Adding a new tax/levy is an Administrator action (GUIDE.md §5:
  // "If a new tax or levy is introduced in the future, an Administrator
  // can add it as a new rule here"). Finance/Billing Admin activates and
  // rates existing rules; see [id]/route.ts.
  const user = await requireRole('GLOBAL_SUPER_ADMIN');

  const body = await request.json();
  const parsed = taxRuleCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.taxRule.findUnique({ where: { name: parsed.data.name } });
  if (existing) {
    return NextResponse.json(
      { error: `A tax rule named "${parsed.data.name}" already exists` },
      { status: 409 },
    );
  }

  const taxRule = await prisma.taxRule.create({
    data: {
      ...parsed.data,
      declaredById: user.id,
      declaredAt: new Date(),
    },
  });

  return NextResponse.json({ taxRule }, { status: 201 });
};
