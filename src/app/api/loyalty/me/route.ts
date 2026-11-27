import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { calculateTier, type LoyaltyTier } from '@/lib/loyalty';

/**
 * Customer-facing loyalty status — PRD §6.11.
 * Returns the authenticated customer's loyalty account with tier and points.
 */
export const GET = async () => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const loyaltyAccount = await prisma.loyaltyAccount.findUnique({
    where: { customerId: customerSession.id },
    include: {
      history: {
        orderBy: { createdAt: 'desc' },
        take: 50,
      },
    },
  });

  if (!loyaltyAccount) {
    return NextResponse.json({ loyaltyAccount: null });
  }

  const tier = calculateTier(loyaltyAccount.pointsBalance);

  return NextResponse.json({
    loyaltyAccount: {
      id: loyaltyAccount.id,
      pointsBalance: loyaltyAccount.pointsBalance,
      tier,
      history: loyaltyAccount.history.map((entry) => ({
        id: entry.id,
        points: entry.points,
        reason: entry.reason,
        createdAt: entry.createdAt,
      })),
    },
  });
};
