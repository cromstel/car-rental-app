import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import {
  diffPricingFields,
  recordPricingChanges,
  type PrismaTransactionClient,
} from '@/lib/pricing/audit';
import { taxRuleUpdateSchema } from '@/types/tax';

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = taxRuleUpdateSchema.omit({ taxRuleId: true }).partial().safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.taxRule.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Tax rule not found' }, { status: 404 });
  }

  const changes = diffPricingFields(
    { active: existing.active, ratePct: existing.ratePct.toString() },
    {
      ...(parsed.data.active === undefined ? {} : { active: parsed.data.active }),
      ...(parsed.data.ratePct === undefined ? {} : { ratePct: String(parsed.data.ratePct) }),
    },
  );

  const taxRule = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const updated = await tx.taxRule.update({
      where: { id },
      data: {
        ...parsed.data,
        declaredById: user.id,
        declaredAt: new Date(),
      },
    });

    if (changes.length > 0) {
      await recordPricingChanges(tx, {
        entity: 'TAX_RULE',
        entityId: id,
        entityLabel: existing.name,
        changedById: user.id,
        changes,
      });
    }

    return updated;
  });

  return NextResponse.json({ taxRule, changed: changes.length > 0 });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN');
  const { id } = await params;

  const existing = await prisma.taxRule.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: 'Tax rule not found' }, { status: 404 });
  }

  await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.taxRule.delete({ where: { id } });
    await recordPricingChanges(tx, {
      entity: 'TAX_RULE',
      entityId: id,
      entityLabel: existing.name,
      changedById: user.id,
      changes: [
        { field: 'status', oldValue: existing.active ? 'active' : 'inactive', newValue: 'deleted' },
      ],
    });
  });

  return NextResponse.json({ success: true });
};
