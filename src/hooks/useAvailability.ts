import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RentalQuote } from '@/lib/pricing';
import type { CreateBookingInput } from '@/types/booking';

export type AvailabilityResult = {
  vehicle: {
    id: string;
    make: string;
    model: string;
    year: number;
    transmission: string | null;
    fuelType: string | null;
    seatingCapacity: number | null;
    photos: string[];
    vehicleType: { id: string; name: string };
    branch: { id: string; name: string };
  };
  quote: RentalQuote;
};

export type AvailabilitySearch = {
  branchId: string;
  dropoffBranchId?: string;
  vehicleTypeId?: string;
  startDate: string;
  endDate: string;
  pointsToRedeem?: number;
};

const fetchAvailability = async (
  search: AvailabilitySearch,
): Promise<{
  results: AvailabilityResult[];
  totalAvailable: number;
  totalInFleet: number;
  loyaltyRedemptionError?: string | null;
}> => {
  const params = new URLSearchParams({
    branchId: search.branchId,
    startDate: search.startDate,
    endDate: search.endDate,
  });
  if (search.dropoffBranchId) params.set('dropoffBranchId', search.dropoffBranchId);
  if (search.vehicleTypeId) params.set('vehicleTypeId', search.vehicleTypeId);
  if (search.pointsToRedeem && search.pointsToRedeem > 0) {
    params.set('pointsToRedeem', String(search.pointsToRedeem));
  }

  const response = await fetch(`/api/availability?${params.toString()}`);
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: unknown };
    throw new Error(typeof body.error === 'string' ? body.error : 'Could not search availability');
  }
  return response.json();
};

/**
 * Availability search — PRD §6.5. `enabled` is driven by the caller so the
 * query only fires once a real search has been submitted; availability is
 * time-sensitive, so results are never served stale.
 */
export const useAvailability = (search: AvailabilitySearch | null) =>
  useQuery({
    queryKey: ['availability', search],
    queryFn: () => fetchAvailability(search as AvailabilitySearch),
    enabled: search !== null,
    staleTime: 0,
    gcTime: 60 * 1000,
  });

export type BookingIssue = { code: string; message: string };

export class BookingRefusedError extends Error {
  readonly issues: BookingIssue[];

  readonly status: number;

  constructor(message: string, issues: BookingIssue[], status: number) {
    super(message);
    this.name = 'BookingRefusedError';
    this.issues = issues;
    this.status = status;
  }
}

export const useCreateBooking = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateBookingInput) => {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: unknown;
          issues?: BookingIssue[];
        };
        const message =
          typeof body.error === 'string' ? body.error : 'Could not complete the booking';
        // Eligibility and credit refusals carry a list of specific reasons
        // — surface all of them, not just a generic failure.
        throw new BookingRefusedError(message, body.issues ?? [], response.status);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
    },
  });
};
