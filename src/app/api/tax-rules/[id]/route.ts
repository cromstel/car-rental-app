import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import {
  diffPricingFields,
  recordPricingChanges,
  type PrismaTransactionClient,
} from '@/lib/pricing/audit';
import { taxRuleUpdateSchema } from '@/types/tax';

/**
 * Activate/deactivate a tax rule or edit its rate — PRD §6.4a,
 * IMPLEMENT.md §14. **Finance/Billing Admin only.** This is the single
 * most consequential setting in the system: activating VAT before CIT is
 * actually VAT-registered with the GRA would mean charging a tax CIT isn't
 * legally set up to collect (GUIDE.md §5).
 *
 * The change and its audit row are written in ONE transaction — GUIDE.md
 * §5 tells the admin their change "is recorded against your account with a
 * timestamp," so the record must not be able to fail independently of the
 * change it describes.
 */
export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('FINANCE_ADMIN', 'ADMIN');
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

  if (changes.length === 0) {
    return NextResponse.json({ taxRule: existing, changed: false });
  }

  const taxRule = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const updated = await tx.taxRule.update({
      where: { id },
      data: {
        ...parsed.data,
        // The declaration is the admin's, and it is re-stamped on every
        // change — "who declared the CURRENT state," while PricingAuditLog
        // keeps the full before/after history (PRD §6.4).
        declaredById: user.id,
        declaredAt: new Date(),
      },
    });

    await recordPricingChanges(tx, {
      entity: 'TAX_RULE',
      entityId: id,
      entityLabel: existing.name,
      changedById: user.id,
      changes,
    });

    return updated;
  });

  return NextResponse.json({ taxRule, changed: true });
};
