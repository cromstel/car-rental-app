import { NextResponse } from 'next/server';

import { getCustomerSession } from '@/lib/auth/require-customer-session';

/**
 * Get the signed-in customer's saved payment methods.
 *
 * `cards` is always empty: CIT has no saved-card feature and stores no card
 * details. Cards are entered on Paystack's hosted checkout at payment time
 * (TODO-CHECKLIST.md §15.8). Populating this array would require a
 * PaymentMethod table holding a server-side tokenization reference, which is
 * a schema change owned elsewhere — until that exists, an empty array is the
 * honest answer, not a placeholder for a PAN.
 */
export const GET = async () => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json(
      { code: 'SESSION_INVALID', message: 'You need to sign in.', statusCode: 401 },
      { status: 401 },
    );
  }

  return NextResponse.json({
    cards: [],
    momo: [],
  });
};
