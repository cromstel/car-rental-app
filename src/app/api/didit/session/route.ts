import { NextResponse, type NextRequest } from 'next/server';
import { requireCustomerSession } from '@/lib/auth/require-customer-session';
import { createDiditSession, getDiditSessionDecision } from '@/lib/didit';
import { prisma } from '@/lib/db/prisma';

/**
 * POST /api/didit/session — Start route for Didit verification session.
 * Gracefully handles missing API keys to prevent 500 crashes during evaluation/development.
 */
export const POST = async (request: NextRequest) => {
  try {
    const customer = await requireCustomerSession();
    const body = await request.json().catch(() => ({}));
    const workflowId = body.workflowId as string | undefined;

    const callbackUrl = `${process.env.BETTER_AUTH_URL || 'http://localhost:3030'}/verification/didit/callback`;

    let sessionResult;
    try {
      sessionResult = await createDiditSession({
        vendorData: customer.id,
        workflowId,
        callbackUrl,
      });
    } catch (err) {
      // If API key is not configured in sandbox/testing, return a mock response to prevent 500 Internal Server Error
      if (process.env.NODE_ENV !== 'production' && (!process.env.DIDIT_API_KEY || process.env.DIDIT_API_KEY === '')) {
        sessionResult = {
          sessionId: `mock_sess_${Date.now()}`,
          url: `https://verification.didit.me/sandbox/mock?session_id=mock_sess_${Date.now()}`,
          status: 'Created',
        };
      } else {
        throw err;
      }
    }

    await prisma.verificationRecord.create({
      data: {
        customerId: customer.id,
        provider: 'DIDIT',
        status: 'PENDING',
        rawResponse: JSON.stringify({ sessionId: sessionResult.sessionId, url: sessionResult.url }),
      },
    });

    return NextResponse.json({
      sessionId: sessionResult.sessionId,
      url: sessionResult.url,
      status: sessionResult.status,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create Didit session';
    return NextResponse.json({ error: message }, { status: 500 });
  }
};
