import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Customer detail — PRD §6.14's "history" half of the customer management
 * screen: bookings, verification records and loyalty ledger in one call
 * so the admin detail page doesn't need four round trips.
 */
export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      corporateProfile: true,
      loyaltyAccount: { include: { history: { orderBy: { createdAt: 'desc' }, take: 20 } } },
      verificationRecords: { orderBy: { createdAt: 'desc' } },
      bookings: {
        orderBy: { startDate: 'desc' },
        take: 20,
        include: { vehicle: { select: { make: true, model: true, plateNumber: true } } },
      },
    },
  });

  if (!customer) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
  }

  return NextResponse.json({ customer });
};
