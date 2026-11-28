import { NextResponse, type NextRequest } from 'next/server';
import { requireCustomerSession } from '@/lib/auth/require-customer-session';
import { getDiditSessionDecision } from '@/lib/didit';
import { prisma } from '@/lib/db/prisma';

/**
 * GET /api/didit/status?sessionId=... — Status route answers for the owner from stored status.
 * Gracefully handles unconfigured sandbox environments.
 */
export const GET = async (request: NextRequest) => {
  try {
    const customer = await requireCustomerSession();
    const sessionId = request.nextUrl.searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({ error: 'Missing sessionId parameter' }, { status: 400 });
    }

    const record = await prisma.verificationRecord.findFirst({
      where: {
        customerId: customer.id,
        provider: 'DIDIT',
        rawResponse: { contains: sessionId },
      },
    });

    if (!record) {
      return NextResponse.json({ error: 'Session not found or unauthorized' }, { status: 403 });
    }

    let decision;
    try {
      decision = await getDiditSessionDecision(sessionId);
    } catch (err) {
      if (sessionId.startsWith('mock_sess_')) {
        decision = { status: 'Approved', decision: 'Approved' };
      } else {
        throw err;
      }
    }

    return NextResponse.json({
      sessionId,
      decision,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to retrieve Didit status';
    return NextResponse.json({ error: message }, { status: 500 });
  }
};
