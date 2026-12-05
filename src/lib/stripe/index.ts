import crypto from 'node:crypto';

/**
 * ============================================================================
 * NOT WIRED INTO ANY ROUTE — RETAINED AS AN OPTIONAL ALTERNATIVE GATEWAY.
 * ============================================================================
 *
 * Nothing in this repository imports this module: no API route, no server
 * action, no script, no test. The `stripe` npm package is NOT a dependency
 * either — the calls below hand-roll the Stripe REST API with `fetch`.
 *
 * The live payment gateway is PAYSTACK (src/lib/paystack/index.ts, verified
 * by src/app/api/payments/paystack/webhook/route.ts). TODO-CHECKLIST.md does
 * not list Stripe as a requirement anywhere, and no checkout flow should be
 * changed to use it.
 *
 * It is kept, rather than deleted, because "the vendor we might switch to
 * later" is a real possibility and a ~150-line hand-written client is
 * cheaper to keep than to rebuild. But treat it as DEAD CODE until someone
 * deliberately wires it: if you are reading this while debugging a payment,
 * this file is not your problem — look at the Paystack path instead.
 *
 * The corresponding env vars (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET) are
 * registered as `optional` in src/lib/env/registry.ts precisely because
 * nothing here needs them to be set.
 *
 * Server-side only — STRIPE_SECRET_KEY never reaches the client.
 */

const STRIPE_BASE_URL = 'https://api.stripe.com/v1';

const getSecretKey = (): string | null => process.env.STRIPE_SECRET_KEY ?? null;

export type InitializeStripeInput = {
  email: string;
  amountGhs: number; // converted to cents / smallest currency unit (×100)
  reference: string; // Booking.id or Payment.id
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
};

export type InitializeStripeResult = {
  checkoutUrl: string;
  sessionId: string;
  reference: string;
};

/** Initialize a Stripe Checkout session server-side. */
export const initializeStripeCheckout = async (
  input: InitializeStripeInput,
): Promise<InitializeStripeResult> => {
  const secretKey = getSecretKey();
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY is not set');
  }

  const params = new URLSearchParams();
  params.append('mode', 'payment');
  params.append('customer_email', input.email);
  params.append('client_reference_id', input.reference);
  params.append('success_url', input.successUrl);
  params.append('cancel_url', input.cancelUrl);
  params.append('payment_method_types[0]', 'card');
  params.append('line_items[0][price_data][currency]', 'ghs');
  params.append(
    'line_items[0][price_data][unit_amount]',
    String(Math.round(input.amountGhs * 100)),
  );
  params.append(
    'line_items[0][price_data][product_data][name]',
    `CIT Car Rentals Booking #${input.reference}`,
  );
  params.append('line_items[0][quantity]', '1');

  if (input.metadata) {
    Object.entries(input.metadata).forEach(([key, val]) => {
      params.append(`metadata[${key}]`, String(val));
    });
  }

  const response = await fetch(`${STRIPE_BASE_URL}/checkout/sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe checkout failed: ${response.status} ${await response.text()}`);
  }

  const body = (await response.json()) as {
    id: string;
    url: string;
    client_reference_id: string;
  };

  return {
    checkoutUrl: body.url,
    sessionId: body.id,
    reference: body.client_reference_id,
  };
};

/** Verify Stripe webhook signature */
export const verifyStripeWebhookSignature = (
  rawBody: string,
  signatureHeader: string | null,
): boolean => {
  if (!signatureHeader) return false;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) return false;

  try {
    // Stripe signature header format: t=timestamp,v1=signature
    const parts = signatureHeader.split(',');
    const timestampPart = parts.find((p) => p.startsWith('t='));
    const signaturePart = parts.find((p) => p.startsWith('v1='));
    if (!timestampPart || !signaturePart) return false;

    const timestamp = timestampPart.split('=')[1];
    const signature = signaturePart.split('=')[1];

    const signedPayload = `${timestamp}.${rawBody}`;
    const expected = crypto.createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');

    const expectedBuffer = Buffer.from(expected, 'utf8');
    const providedBuffer = Buffer.from(signature, 'utf8');
    if (expectedBuffer.length !== providedBuffer.length) return false;
    return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  } catch {
    return false;
  }
};

/** Refund a Stripe charge */
export const refundStripeCharge = async (input: {
  paymentIntentId: string;
  amountGhs: number;
  reason?: string;
}): Promise<{ refundId: string; status: string; amountGhs: number }> => {
  const secretKey = getSecretKey();
  if (!secretKey) throw new Error('STRIPE_SECRET_KEY is not set');

  const params = new URLSearchParams();
  params.append('payment_intent', input.paymentIntentId);
  params.append('amount', String(Math.round(input.amountGhs * 100)));
  if (input.reason) {
    params.append('reason', 'requested_by_customer');
  }

  const response = await fetch(`${STRIPE_BASE_URL}/refunds`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    throw new Error(`Stripe refund failed: ${response.status} ${await response.text()}`);
  }

  const body = (await response.json()) as {
    id: string;
    status: string;
    amount: number;
  };

  return {
    refundId: body.id,
    status: body.status,
    amountGhs: body.amount / 100,
  };
};
