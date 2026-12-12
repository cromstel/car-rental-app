import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { paginationQuerySchema } from '@/types/common';

/**
 * Price history — PRD §6.4's "Full price history/audit trail". Read-only
 * by design: an audit log that anything can edit isn't an audit log, so
 * there is deliberately no POST/PATCH/DELETE here. Rows are written only
 * by lib/pricing/audit.ts, inside the same transaction as the change.
 *
 * Restricted to Finance/Billing Admin and Administrator — it exposes who
 * changed what and when across every pricing setting.
 */
export const GET = async (request: NextRequest) => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  const entity = request.nextUrl.searchParams.get('entity') ?? undefined;
  const entityId = request.nextUrl.searchParams.get('entityId') ?? undefined;
  const where = { ...(entity ? { entity } : {}), ...(entityId ? { entityId } : {}) };

  const [entries, total] = await Promise.all([
    prisma.pricingAuditLog.findMany({
      where,
      orderBy: { changedAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { changedBy: { select: { id: true, fullName: true } } },
    }),
    prisma.pricingAuditLog.count({ where }),
  ]);

  return NextResponse.json({ entries, total, page, pageSize });
};
