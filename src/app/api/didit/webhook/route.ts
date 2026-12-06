import { NextResponse, type NextRequest } from 'next/server';
import { VerificationStatus } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { verifyDiditWebhookSignature } from '@/lib/didit';
import { checkRateLimit } from '@/lib/redis';

/**
 * POST /api/didit/webhook — Secure webhook handler for Didit events.
 * Verifies signature, timestamp, deduplicates, and updates verification / transaction status.
 */
export const POST = async (request: NextRequest) => {
  const rawBody = await request.text();
  const signature = request.headers.get('X-Signature') ?? request.headers.get('X-Signature-V2');
  const timestamp = request.headers.get('X-Timestamp');

  if (!verifyDiditWebhookSignature(rawBody, signature, timestamp)) {
    return NextResponse.json({ error: 'Invalid signature or expired timestamp' }, { status: 401 });
  }

  // Rate limit after signature verification. Limit: 60 req/min per IP.
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const rateLimit = await checkRateLimit(`didit-webhook:${ip}`, 60, 60);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        statusCode: 429,
      },
      {
        status: 429,
        headers: {
          'Retry-After': '60',
          'X-RateLimit-Limit': '60',
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 });
  }

  const eventId = (payload.event_id ?? payload.id) as string | undefined;
  const sessionId = (payload.session_id ??
    (payload.data as Record<string, unknown>)?.session_id) as string | undefined;
  const vendorData = (payload.vendor_data ??
    (payload.data as Record<string, unknown>)?.vendor_data) as string | undefined;

  if (!sessionId || !vendorData) {
    return NextResponse.json(
      { received: true, handled: false, reason: 'Missing session_id or vendor_data' },
      { status: 200 },
    );
  }

  // Verify session belongs to customer (vendorData = customerId)
  const customer = await prisma.customer.findUnique({
    where: { id: vendorData },
  });

  if (!customer) {
    return NextResponse.json(
      { received: true, handled: false, reason: 'Unknown customer / vendor_data' },
      { status: 200 },
    );
  }

  // --- Deduplication -------------------------------------------------------
  // Didit retries a webhook until it gets a 2xx, and the same decision
  // event can be delivered more than once. Without this check, every
  // retry would append another `VerificationRecord` for the same decision
  // — the customer's verification history would fill with duplicates of
  // one event, and an operator reviewing it would see several "Approved"
  // rows where there was one decision.
  //
  // The event id is the natural key (Didit sends `event_id`); where it is
  // absent we fall back to the session id, which is also stable per
  // session. Both are stored in `result` — the same pattern the Smile ID
  // webhook uses for its `job_id`.
  const dedupeKey = eventId ?? sessionId;
  const alreadyProcessed = await prisma.verificationRecord.findFirst({
    where: {
      customerId: customer.id,
      provider: 'DIDIT',
      result: { contains: dedupeKey },
    },
    select: { id: true },
  });

  if (alreadyProcessed) {
    return NextResponse.json({
      received: true,
      handled: true,
      alreadyProcessed: true,
    });
  }

  const status =
    ((payload.status ?? (payload.decision as Record<string, unknown>)?.status) as string) ??
    'Approved';

  // Map Didit status ('Approved', 'Declined', 'In Review')
  let verificationStatus: VerificationStatus = VerificationStatus.PENDING;
  if (status === 'Approved' || status === 'APPROVED') {
    verificationStatus = VerificationStatus.VERIFIED;
  } else if (status === 'Declined' || status === 'DECLINED') {
    verificationStatus = VerificationStatus.REJECTED;
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: customer.id },
      data: { verificationStatus },
    });

    await tx.verificationRecord.create({
      data: {
        customerId: customer.id,
        provider: 'DIDIT',
        // `result` carries the dedupe key so a retry can be recognised.
        // The raw body stays in `rawResponse` for the audit trail.
        result: JSON.stringify({ eventId: dedupeKey, sessionId }),
        status: verificationStatus,
        rawResponse: rawBody,
      },
    });
  });

  return NextResponse.json({ received: true, handled: true });
};
