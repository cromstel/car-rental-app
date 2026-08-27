import crypto from 'node:crypto';

/**
 * Paystack integration — PRD §6.6, IMPLEMENT.md §6. Card + Ghana Mobile
 * Money (MTN, AirtelTigo, Telecel) both go through Paystack's own MoMo
 * channel parameter rather than a separate MoMo integration. Server-side
 * only — PAYSTACK_SECRET_KEY never reaches the client.
 */

const PAYSTACK_BASE_URL = 'https://api.paystack.co';

const getSecretKey = (): string => {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error('PAYSTACK_SECRET_KEY is not set (.env.example, IMPLEMENT.md §4)');
  return key;
};

export type InitializeTransactionInput = {
  email: string;
  amountGhs: number; // converted to pesewas (×100) before calling Paystack
  reference: string; // Booking.id or Payment.id — idempotency key
  momoProvider?: 'MTN' | 'AIRTELTIGO' | 'TELECEL';
  metadata?: Record<string, unknown>;
};

export type InitializeTransactionResult = {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
};

/** Initialize a transaction server-side (IMPLEMENT.md §6 — never trust a
 * client-initiated charge). Works for both card and MoMo — Paystack routes
 * by the channel/mobile_money parameter, not a separate integration. */
export const initializeTransaction = async (
  input: InitializeTransactionInput,
): Promise<InitializeTransactionResult> => {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.email,
      amount: Math.round(input.amountGhs * 100),
      reference: input.reference,
      currency: 'GHS',
      channels: input.momoProvider ? ['mobile_money'] : ['card'],
      metadata: input.metadata,
    }),
  });

  if (!response.ok) {
    throw new Error(`Paystack initialize failed: ${response.status} ${await response.text()}`);
  }

  const body = (await response.json()) as {
    data: { authorization_url: string; access_code: string; reference: string };
  };
  return {
    authorizationUrl: body.data.authorization_url,
    accessCode: body.data.access_code,
    reference: body.data.reference,
  };
};

/** Verify a Paystack webhook's signature — IMPLEMENT.md §6: "never trust
 * client-side confirmation alone." Call this before acting on any webhook
 * payload in app/api/payments/paystack/webhook/route.ts. */
export const verifyPaystackWebhookSignature = (
  rawBody: string,
  signatureHeader: string | null,
): boolean => {
  if (!signatureHeader) return false;
  const webhookSecret = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new Error('PAYSTACK_WEBHOOK_SECRET is not set (.env.example, IMPLEMENT.md §4)');
  }
  const expected = crypto.createHmac('sha512', webhookSecret).update(rawBody).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
};

/** Verify a transaction's status directly with Paystack (belt-and-braces
 * alongside webhook verification, IMPLEMENT.md §6). */
export const verifyTransaction = async (
  reference: string,
): Promise<{ status: string; amountGhs: number }> => {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/verify/${reference}`, {
    headers: { Authorization: `Bearer ${getSecretKey()}` },
  });
  if (!response.ok) {
    throw new Error(`Paystack verify failed: ${response.status} ${await response.text()}`);
  }
  const body = (await response.json()) as { data: { status: string; amount: number } };
  return { status: body.data.status, amountGhs: body.data.amount / 100 };
};
