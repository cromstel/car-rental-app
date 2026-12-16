import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MomoProviderName, PaymentMethodName } from '@/types/payment';

export type MyBooking = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  totalGhs: string;
  depositGhs: string;
  gpsConsentAcceptedAt?: string | null;
  pickupBranchId?: string;
  vehicle: {
    id: string;
    make: string;
    model: string;
    year: number;
    vehicleType: { id: string; name: string };
  };
};

const fetchMyBookings = async (): Promise<{ bookings: MyBooking[]; total: number }> => {
  const response = await fetch('/api/bookings?page=1&pageSize=50');
  if (!response.ok) {
    if (response.status === 401) throw new Error('Please sign in to see your bookings.');
    throw new Error('Could not load your bookings');
  }
  const body = (await response.json()) as {
    data?: { bookings: MyBooking[]; total: number };
    bookings?: MyBooking[];
    total?: number;
  };
  if (body.data) return body.data;
  // Backwards-compatible shape (top-level bookings/total) — keep this
  // fallback until every consumer is updated to the envelope form.
  return { bookings: body.bookings ?? [], total: body.total ?? 0 };
};

/** A customer's own bookings — the API scopes this to the session's
 * customer id, so there is no id to pass and none to tamper with. */
export const useMyBookings = () =>
  useQuery({ queryKey: ['my-bookings'], queryFn: fetchMyBookings, staleTime: 15 * 1000 });

export type InitiatePaymentInput = {
  bookingId: string;
  method: PaymentMethodName;
  momoProvider?: MomoProviderName;
  momoNumber?: string;
};

export const useInitiatePayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      input: InitiatePaymentInput,
    ): Promise<{ authorizationUrl: string; reference: string; amountGhs: number }> => {
      const response = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: unknown };
        throw new Error(
          typeof body.error === 'string' ? body.error : 'Could not start the payment',
        );
      }
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-bookings'] }),
  });
};
