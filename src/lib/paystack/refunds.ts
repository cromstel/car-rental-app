import { getSecretKey, PAYSTACK_BASE_URL } from './index';

export type RefundInput = {
  /** The original transaction/reference from the Payment row */
  transactionReference: string;
  /** Amount in GHS to refund (partial or full) */
  amountGhs: number;
  /** Reason for the refund (shown in Paystack dashboard) */
  reason?: string;
};

export type RefundResult = {
  /** Paystack refund ID */
  refundId: number | string;
  /** Refund status: pending, success, failed */
  status: string;
  /** Amount refunded in GHS */
  amountGhs: number;
  /** Reference to the original transaction */
  transaction: string;
};

/**
 * Initiate a refund via Paystack.
 *
 * Partial refunds are the norm (cancellation fees, partial returns), so
 * the amount is always sent explicitly rather than using Paystack's
 * refund-the-lot default.
 *
 * @throws Error if the refund request fails (network error, invalid reference, etc.)
 */
export const initiateRefund = async (input: RefundInput): Promise<RefundResult> => {
  if (input.amountGhs <= 0) {
    throw new Error('Refund amount must be greater than zero');
  }

  const secretKey = getSecretKey();
  const response = await fetch(`${PAYSTACK_BASE_URL}/refund`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      transaction: input.transactionReference,
      amount: Math.round(input.amountGhs * 100), // Convert to pesewas
      currency: 'GHS',
      merchant_note: input.reason?.slice(0, 200), // Paystack limit: 200 chars
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Paystack refund failed: ${response.status} ${errorText}`);
  }

  const body = (await response.json()) as {
    data: {
      id: number | string;
      status: string;
      amount: number; // in pesewas
      transaction: string;
    };
  };

  return {
    refundId: body.data.id,
    status: body.data.status,
    amountGhs: body.data.amount / 100, // Convert to GHS
    transaction: body.data.transaction,
  };
};

/**
 * Fetch the status of a refund.
 * Useful for reconciliation or polling until completion.
 */
export const getRefundStatus = async (
  refundId: number | string,
): Promise<{
  id: number | string;
  status: string;
  amount: number; // in GHS
  transaction: string;
  refunded_at: string | null; // ISO date when refund completed
}> => {
  const secretKey = getSecretKey();
  const response = await fetch(`${PAYSTACK_BASE_URL}/refund/${refundId}`, {
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Paystack refund status fetch failed: ${response.status} ${errorText}`);
  }

  const body = (await response.json()) as {
    data: {
      id: number | string;
      status: string;
      amount: number; // in pesewas
      transaction: string;
      refunded_at: string | null;
    };
  };

  return {
    id: body.data.id,
    status: body.data.status,
    amount: body.data.amount / 100, // Convert to GHS
    transaction: body.data.transaction,
    refunded_at: body.data.refunded_at,
  };
};

/**
 * List refunds for a transaction.
 */
export const listRefunds = async (params?: {
  perPage?: number;
  page?: number;
  status?: string; // pending, success, failed
}): Promise<{
  data: Array<{
    id: number | string;
    status: string;
    amount: number;
    transaction: string;
    refunded_at: string | null;
    created_at: string;
  }>;
}> => {
  const searchParams = new URLSearchParams();
  if (params?.perPage) searchParams.set('perPage', String(params.perPage));
  if (params?.page) searchParams.set('page', String(params.page));
  if (params?.status) searchParams.set('status', params.status);

  const secretKey = getSecretKey();
  const response = await fetch(`${PAYSTACK_BASE_URL}/refund?${searchParams.toString()}`, {
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Paystack list refunds failed: ${response.status} ${errorText}`);
  }

  return response.json();
};

/**
 * Refund status constants
 */
export const RefundStatus = {
  PENDING: 'pending',
  SUCCESS: 'success',
  FAILED: 'failed',
} as const;

export type RefundStatusType = (typeof RefundStatus)[keyof typeof RefundStatus];
