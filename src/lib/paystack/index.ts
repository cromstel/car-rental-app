import crypto from 'node:crypto';

/**
 * Paystack integration — PRD §6.6, IMPLEMENT.md §6. Card + Ghana Mobile
 * Money (MTN, AirtelTigo, Telecel) both go through Paystack's own MoMo
 * channel parameter rather than a separate MoMo integration. Server-side
 * only — PAYSTACK_SECRET_KEY never reaches the client.
 */

export const PAYSTACK_BASE_URL = 'https://api.paystack.co';

export const getSecretKey = (): string => {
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

/**
 * Verify a Paystack webhook's signature — IMPLEMENT.md §6: "never trust
 * client-side confirmation alone." Call this before acting on any webhook
 * payload in app/api/payments/paystack/webhook/route.ts.
 *
 * The length check before `timingSafeEqual` is not defensive padding:
 * `crypto.timingSafeEqual` THROWS a RangeError when the two buffers differ
 * in length. Comparing straight against an attacker-controlled header meant
 * any forged signature of the wrong length raised an unhandled exception
 * instead of returning `false` — turning a rejected forgery into a 500, and
 * making "this signature is invalid" indistinguishable from "the payment
 * service is broken" in the logs. Length is not a secret (an HMAC-SHA512
 * hex digest is always 128 characters), so comparing it up front leaks
 * nothing while keeping the actual digest comparison constant-time.
 */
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
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const providedBuffer = Buffer.from(signatureHeader, 'utf8');
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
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

export type RefundResult = {
  /** Paystack's own refund id, stored so a refund can be traced later. */
  reference: string;
  status: string;
  amountGhs: number;
};

/**
 * Reverse a card/MoMo charge — PRD §6.7's "Paystack reversal (card/MoMo
 * where supported)".
 *
 * Partial refunds are the norm here, not the exception: a late
 * cancellation returns 95% of the rental charge plus the whole deposit, so
 * the amount is always sent explicitly rather than relying on Paystack's
 * refund-the-lot default.
 *
 * "Where supported" is load-bearing. Paystack can decline a reversal (an
 * expired authorization, a MoMo wallet that will not accept a push), so
 * this throws on failure and the caller records the refund as still
 * PENDING rather than telling the customer money is on its way when it is
 * not.
 */
export type ListTransactionsInput = {
  from?: string;
  to?: string;
  perPage?: number;
  page?: number;
};

export type ListTransactionsResult = {
  data: Array<{
    id: number | string;
    reference: string;
    status: string;
    amount: number; // in pesewas
    channel: string;
    paidAt: string;
    createdAt: string;
  }>;
  meta: {
    total: number;
    skipped: number;
    perPage: number;
    page: number;
    pageCount: number;
  };
};

/** List recent Paystack transactions for reconciliation (IMPLEMENT.md §6). */
export const listTransactions = async (
  input: ListTransactionsInput = {},
): Promise<ListTransactionsResult> => {
  const params = new URLSearchParams();
  if (input.from) params.set('from', input.from);
  if (input.to) params.set('to', input.to);
  if (input.perPage) params.set('perPage', String(input.perPage));
  if (input.page) params.set('page', String(input.page));

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction?${params.toString()}`, {
    headers: { Authorization: `Bearer ${getSecretKey()}` },
  });

  if (!response.ok) {
    throw new Error(`Paystack list failed: ${response.status} ${await response.text()}`);
  }

  const body = (await response.json()) as ListTransactionsResult;
  return body;
};

export const refundTransaction = async (input: {
  /** The original transaction reference from the Payment row. */
  transactionReference: string;
  amountGhs: number;
  reason?: string;
}): Promise<RefundResult> => {
  if (input.amountGhs <= 0) {
    throw new Error('Refund amount must be greater than zero');
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      transaction: input.transactionReference,
      amount: Math.round(input.amountGhs * 100),
      currency: 'GHS',
      merchant_note: input.reason?.slice(0, 200),
    }),
  });

  if (!response.ok) {
    throw new Error(`Paystack refund failed: ${response.status} ${await response.text()}`);
  }

  const body = (await response.json()) as {
    data: { id: number | string; status: string; amount: number };
  };

  return {
    reference: String(body.data.id),
    status: body.data.status,
    amountGhs: body.data.amount / 100,
  };
};
