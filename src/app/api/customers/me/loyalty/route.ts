import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { paginationQuerySchema } from '@/types/common';

/**
 * The signed-in customer's own loyalty balance and history — PRD §6.11.
 *
 * Loyalty was previously readable only by staff (the admin customer-detail
 * screen); customers had no way to see their own points at all. Deliberately
 * scoped to the session's own account — there is no `:customerId` form of
 * this route, so one customer cannot read another's balance.
 *
 * Provisions the account on first read rather than assuming one exists:
 * nothing creates a LoyaltyAccount at registration, so a customer who has
 * not completed a rental yet has no row. Returning a zero balance is more
 * honest than a 404 on a feature they are enrolled in by default.
 */
export const GET = async (request: NextRequest) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  const account = await prisma.loyaltyAccount.upsert({
    where: { customerId: customerSession.id },
    create: { customerId: customerSession.id },
    update: {},
    select: { id: true, pointsBalance: true, tier: true },
  });

  const [history, total] = await Promise.all([
    prisma.loyaltyLedgerEntry.findMany({
      where: { loyaltyAccountId: account.id },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: { id: true, points: true, reason: true, createdAt: true },
    }),
    prisma.loyaltyLedgerEntry.count({ where: { loyaltyAccountId: account.id } }),
  ]);

  return NextResponse.json({
    loyalty: { pointsBalance: account.pointsBalance, tier: account.tier },
    history,
    total,
    page,
    pageSize,
  });
};
