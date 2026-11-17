import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';

/**
 * Get the signed-in customer's saved payment methods.
 * Returns both cards (from Paystack customers) and MoMo accounts.
 */
export const GET = async () => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json(
      { code: 'SESSION_INVALID', message: 'You need to sign in.', statusCode: 401 },
      { status: 401 },
    );
  }

  // For now, return empty arrays since we don't have a PaymentMethod table yet
  // This would be populated from Paystack customer tokens in a real implementation
  return NextResponse.json({
    cards: [],
    momo: [],
  });
};
