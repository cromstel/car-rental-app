import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import {
  diffPricingFields,
  recordPricingChanges,
  type PrismaTransactionClient,
} from '@/lib/pricing/audit';
import { feeRuleUpdateSchema } from '@/types/fee';

/**
 * Edit an extra-fee amount or toggle it — PRD §6.4. Finance/Billing Admin
 * only, and audited in the same transaction as the change, exactly like
 * tax rules (see ../tax-rules/[id]/route.ts for the reasoning).
 */
export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = feeRuleUpdateSchema.partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.feeRule.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Fee rule not found' }, { status: 404 });
  }

  const changes = diffPricingFields(
    { amountGhs: existing.amountGhs.toString(), active: existing.active },
    {
      ...(parsed.data.amountGhs === undefined ? {} : { amountGhs: String(parsed.data.amountGhs) }),
      ...(parsed.data.active === undefined ? {} : { active: parsed.data.active }),
    },
  );

  if (changes.length === 0) {
    return NextResponse.json({ feeRule: existing, changed: false });
  }

  const feeRule = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const updated = await tx.feeRule.update({
      where: { id },
      data: { ...parsed.data, updatedById: user.id },
    });

    await recordPricingChanges(tx, {
      entity: 'FEE_RULE',
      entityId: id,
      entityLabel: existing.label,
      changedById: user.id,
      changes,
    });

    return updated;
  });

  return NextResponse.json({ feeRule, changed: true });
};
