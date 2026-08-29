import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export type RefundRoute = 'PAYSTACK_REVERSAL' | 'CASH_AT_BRANCH' | 'INVOICE_CREDIT' | 'NONE';

export type CancellationQuote = {
  bookingId: string;
  policyTier: 'FREE_24H' | 'FEE_5PCT';
  freeUntil: string;
  feeGhs: number;
  refundGhs: number;
  outstandingFeeGhs: number;
  depositRefundGhs: number;
  refundRoute: RefundRoute;
  refundInstruction: string;
};

export type CancellationResult = CancellationQuote & {
  status: 'CANCELLED' | 'NO_SHOW';
  reason: string;
  refundStatus: 'PENDING' | 'COMPLETED' | 'NOT_APPLICABLE';
  refundError?: string;
};

const readError = async (response: Response, fallback: string): Promise<never> => {
  const body = (await response.json().catch(() => ({}))) as { error?: unknown };
  throw new Error(typeof body.error === 'string' ? body.error : fallback);
};

/**
 * What cancelling this booking would cost, without cancelling it — PRD
 * §6.7 requires the policy to be shown to the customer, and a fee first
 * seen on the receipt is not "shown". Only enabled for bookings that can
 * still be cancelled, so it isn't fetched for every row on the page.
 */
export const useCancellationQuote = (bookingId: string, enabled: boolean) =>
  useQuery({
    queryKey: ['cancellation-quote', bookingId],
    enabled,
    staleTime: 60 * 1000,
    queryFn: async (): Promise<CancellationQuote> => {
      const response = await fetch(`/api/bookings/${bookingId}/cancel`);
      if (!response.ok) await readError(response, 'Could not load the cancellation terms');
      return response.json();
    },
  });

export const useCancelBooking = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      bookingId: string;
      citInitiated?: boolean;
    }): Promise<CancellationResult> => {
      const response = await fetch(`/api/bookings/${input.bookingId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ citInitiated: input.citInitiated ?? false }),
      });
      if (!response.ok) await readError(response, 'Could not cancel this booking');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['no-shows'] });
    },
  });
};

export type NoShowCandidate = {
  id: string;
  startDate: string;
  graceExpiredAt: string;
  totalGhs: string;
  customer: { id: string; fullName: string; phone: string };
  vehicle: { id: string; make: string; model: string; plateNumber: string };
};

export const useNoShowCandidates = () =>
  useQuery({
    queryKey: ['no-shows'],
    staleTime: 30 * 1000,
    queryFn: async (): Promise<{ graceWindowHours: number; bookings: NoShowCandidate[] }> => {
      const response = await fetch('/api/bookings/no-shows');
      if (!response.ok) await readError(response, 'Could not load no-show candidates');
      return response.json();
    },
  });

export type SweepResult = {
  markedCount: number;
  marked: (CancellationResult & { customer: { fullName: string } })[];
  skipped: { id: string; reason: string }[];
  flagged: { customerId: string; noShowCount: number; message: string }[];
};

export const useMarkNoShows = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bookingIds?: string[]): Promise<SweepResult> => {
      const response = await fetch('/api/bookings/no-shows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bookingIds ? { bookingIds } : {}),
      });
      if (!response.ok) await readError(response, 'Could not mark the no-shows');
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['no-shows'] }),
  });
};

/** Log that the customer rang the branch — takes the booking out of the
 * no-show sweep (PRD §6.7). Staff only. */
export const useLogCustomerContact = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (bookingId: string): Promise<{ message: string }> => {
      const response = await fetch(`/api/bookings/${bookingId}/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!response.ok) await readError(response, 'Could not log the contact');
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['no-shows'] }),
  });
};
