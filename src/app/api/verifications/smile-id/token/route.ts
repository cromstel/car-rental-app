import { NextResponse } from 'next/server';

import { generateSmileIdToken } from '@/lib/smile-id';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';

/**
 * POST /api/verifications/smile-id/token — Issue a Smile ID JWT for browser submission.
 * Customer-authenticated only (401 if absent).
 */
export const POST = async () => {
  const customer = await getCustomerSessionOrNull();

  if (!customer) {
    return NextResponse.json(
      { error: 'Unauthorized — customer session required' },
      { status: 401 },
    );
  }

  try {
    const token = await generateSmileIdToken(customer.id);
    return NextResponse.json({ token });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to generate token';
    return NextResponse.json({ error: message }, { status: 500 });
  }
};
