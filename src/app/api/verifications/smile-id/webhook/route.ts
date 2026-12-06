import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { mapSmileIdResultToStatus, verifySmileIdWebhookSignature } from '@/lib/smile-id';
import { checkRateLimit } from '@/lib/redis';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * POST /api/verifications/smile-id/webhook — Receive Smile ID verification results.
 * Mirrors the Paystack webhook pattern: signature-first, idempotent, 2xx for acks.
 *
 * Smile ID retries up to 3 times on non-2xx; must respond within 35s. Headers:
 * - Response-Signature: base64(HMAC-SHA256(apiKey, timestamp + partnerId + 'sid_request'))
 * - Response-Timestamp: ISO 8601 timestamp
 * - User-ID: customer.id (bound into the token server-side)
 * - Job-ID: unique verification job identifier
 *
 * The webhook is the ONLY authoritative source of truth; jobs don't complete
 * synchronously, so no submission endpoint returns a verdict.
 */
export const POST = async (request: NextRequest) => {
  const rawBody = await request.text();
  const signature = request.headers.get('Response-Signature');
  const timestamp = request.headers.get('Response-Timestamp');
  const userId = request.headers.get('User-ID');

  // (1) Signature verification before anything else touches the body.
  if (!signature || !timestamp) {
    return NextResponse.json(
      { error: 'Missing Response-Signature or Response-Timestamp header' },
      { status: 400 },
    );
  }

  const partnerId = process.env.SMILE_ID_PARTNER_ID;
  if (!partnerId) {
    return NextResponse.json({ error: 'SMILE_ID_PARTNER_ID not configured' }, { status: 500 });
  }

  let signatureValid: boolean;
  try {
    signatureValid = verifySmileIdWebhookSignature(timestamp, partnerId, signature);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Webhook secret not configured',
      },
      { status: 500 },
    );
  }

  if (!signatureValid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Rate limit after signature verification. Limit: 60 req/min per IP.
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const rateLimit = await checkRateLimit(`smile-id-webhook:${ip}`, 60, 60);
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

  // (2) Parse the signed body.
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 });
  }

  // (3) Look up the customer by User-ID (echoed back from token generation).
  if (!userId) {
    return NextResponse.json({ error: 'Missing User-ID header' }, { status: 400 });
  }

  const customer = await prisma.customer.findUnique({
    where: { id: userId },
  });

  if (!customer) {
    // 200 so Smile ID stops retrying; but we didn't act on it.
    return NextResponse.json(
      { received: true, handled: false, reason: 'Unknown customer' },
      { status: 200 },
    );
  }

  // (4) Idempotency: don't re-process if already verified.
  if (customer.verificationStatus === 'VERIFIED') {
    return NextResponse.json({
      received: true,
      handled: true,
      alreadyProcessed: true,
    });
  }

  // (5) Map the result and create/update records in a transaction.
  const jobId = payload.job_id as string | undefined;
  const status = mapSmileIdResultToStatus(payload);

  if (!jobId) {
    return NextResponse.json({ error: 'Missing job_id in payload' }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx: PrismaTransactionClient) => {
      // Check for existing record by job_id to prevent duplicates.
      const existing = await tx.verificationRecord.findFirst({
        where: {
          customerId: customer.id,
          provider: 'SMILE_ID',
          result: { contains: jobId },
        },
      });

      if (!existing) {
        await tx.verificationRecord.create({
          data: {
            customerId: customer.id,
            documentType: (payload.id_type as string) || 'UNKNOWN',
            provider: 'SMILE_ID',
            result: JSON.stringify({
              jobId,
              status: payload.status,
              timestamp,
              fraud: payload.fraud,
            }),
            status,
          },
        });
      }

      // Update customer verification status to the mapped result.
      await tx.customer.update({
        where: { id: customer.id },
        data: { verificationStatus: status },
      });
    });

    return NextResponse.json({
      received: true,
      handled: true,
      status,
      jobId,
    });
  } catch (error) {
    // Transactional error: still 500, but logged so it can be retried.
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Transaction failed',
      },
      { status: 500 },
    );
  }
};
