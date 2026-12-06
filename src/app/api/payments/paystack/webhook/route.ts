import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { verifyPaystackWebhookSignature } from '@/lib/paystack';
import { notifyBookingConfirmed } from '@/lib/notifications/events';
import { checkRateLimit } from '@/lib/redis';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Paystack payment webhook — PRD §6.6, IMPLEMENT.md §6. This is the ONLY
 * place a booking becomes CONFIRMED off the back of a card/MoMo payment:
 * the browser's redirect back from Paystack is a hint, never proof
 * ("never trust client-side confirmation alone").
 *
 * Four things this route has to get right, none of them optional:
 *
 *  1. **Signature first, parse second.** The HMAC is computed over the RAW
 *     body, so we read `request.text()` and verify before `JSON.parse`.
 *     Parsing first and re-serialising would change whitespace and key
 *     order and break every signature.
 *  2. **Amount check.** A valid signature proves Paystack sent the event,
 *     not that the customer paid the right amount. Without comparing the
 *     charged amount to what we recorded, a GHS 1 charge could confirm a
 *     GHS 1,000 rental.
 *  3. **Idempotency.** Paystack retries until it gets a 2xx, and will
 *     happily deliver the same event more than once. Re-processing a
 *     already-PAID payment must be a no-op, not a second confirmation.
 *  4. **Answer fast, and answer 200 for anything we've handled.** Returning
 *     a 4xx/5xx for an event we simply don't care about makes Paystack
 *     retry it forever.
 */

// Events that move money. Anything else is acknowledged and ignored.
const HANDLED_EVENTS = new Set(['charge.success']);

type PaystackChargeEvent = {
  event: string;
  data?: {
    reference?: string;
    amount?: number; // pesewas
    status?: string;
    currency?: string;
  };
};

export const POST = async (request: NextRequest) => {
  // (1) Raw body, verified before anything else touches it.
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature');

  let signatureValid: boolean;
  try {
    signatureValid = verifyPaystackWebhookSignature(rawBody, signature);
  } catch (error) {
    // A missing PAYSTACK_WEBHOOK_SECRET is a deployment fault, not a forged
    // request — 500 so it is noticed, rather than 401 which would look like
    // an attack while payments silently never confirm.
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Webhook secret not configured' },
      { status: 500 },
    );
  }

  if (!signatureValid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Rate limit AFTER signature verification so forged requests do not consume
  // the legitimate sender's quota. Limit: 60 req/min (well above Paystack retry bursts).
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const rateLimit = await checkRateLimit(`paystack-webhook:${ip}`, 60, 60);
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

  let payload: PaystackChargeEvent;
  try {
    payload = JSON.parse(rawBody) as PaystackChargeEvent;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 });
  }

  if (!HANDLED_EVENTS.has(payload.event)) {
    // Acknowledged so Paystack stops retrying an event we don't act on.
    return NextResponse.json({ received: true, handled: false, event: payload.event });
  }

  const reference = payload.data?.reference;
  if (!reference) {
    return NextResponse.json({ error: 'Missing transaction reference' }, { status: 400 });
  }

  const payment = await prisma.payment.findFirst({
    where: { paystackReference: reference },
    include: { booking: true },
  });

  if (!payment) {
    // Unknown reference: acknowledge rather than retry forever. Worth
    // alerting on — it means Paystack has a transaction we have no record
    // of, which is a reconciliation problem, not a transient failure.
    return NextResponse.json(
      { received: true, handled: false, reason: 'Unknown reference' },
      { status: 200 },
    );
  }

  // (3) Idempotent: a repeat delivery of an already-settled payment is fine.
  if (payment.status === 'PAID') {
    return NextResponse.json({ received: true, handled: true, alreadyProcessed: true });
  }

  // (2) The charged amount must match what we recorded for this payment.
  const expectedPesewas = Math.round(Number(payment.amountGhs) * 100);
  const chargedPesewas = payload.data?.amount ?? 0;
  const currency = payload.data?.currency ?? 'GHS';

  if (chargedPesewas !== expectedPesewas || currency !== 'GHS') {
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'FAILED' },
    });
    // 200, because retrying will not change the outcome — but recorded as
    // FAILED so it surfaces rather than sitting silently PENDING.
    return NextResponse.json(
      {
        received: true,
        handled: false,
        reason: 'Amount or currency mismatch',
        expectedPesewas,
        chargedPesewas,
        currency,
      },
      { status: 200 },
    );
  }

  if (payload.data?.status !== 'success') {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
    return NextResponse.json({ received: true, handled: true, paymentStatus: 'FAILED' });
  }

  // Payment and booking move together — a PAID payment against a still
  // PENDING booking would let the vehicle be released out from under a
  // customer who has already been charged.
  await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: 'PAID' } });
    await tx.booking.update({
      where: { id: payment.bookingId },
      data: { status: 'CONFIRMED' },
    });
  });

  // Told after the transaction commits, never inside it — an outbound HTTP
  // call to the mail provider holds database locks for as long as the
  // provider takes to answer, and a provider timeout would roll back a
  // payment the customer has already made. `notifyBookingConfirmed` is
  // itself best-effort: a mail outage cannot un-confirm a paid booking.
  await notifyBookingConfirmed(payment.bookingId);

  return NextResponse.json({ received: true, handled: true, paymentStatus: 'PAID' });
};
