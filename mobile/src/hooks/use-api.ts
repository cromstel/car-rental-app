import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiJson } from '@/lib/api/client';

/**
 * Every server call the app makes, in one module.
 *
 * Kept together deliberately: the alternative is each screen hand-rolling
 * `apiJson` + a query key + error handling, which is how the same fetch
 * logic ends up written eight slightly-different times. Query keys live
 * here too, so invalidation after a mutation can't drift out of sync with
 * the key a screen reads from.
 *
 * Response shapes mirror the route handlers in src/app/api — see those for
 * the authoritative contract.
 */

export const queryKeys = {
  branches: ['branches'] as const,
  vehicleTypes: ['vehicle-types'] as const,
  availability: (params: AvailabilityParams) => ['availability', params] as const,
  bookings: ['bookings'] as const,
  booking: (id: string) => ['booking', id] as const,
  tracking: (id: string) => ['tracking', id] as const,
  loyalty: ['loyalty'] as const,
  conversations: ['conversations'] as const,
  conversation: (id: string) => ['conversation', id] as const,
  me: ['me'] as const,
};

// --- Catalogue (public routes — no session required) --------------------

export type Branch = {
  id: string;
  name: string;
  city: string | null;
  ghanaPostGpsCode: string;
};

export type VehicleType = {
  id: string;
  name: string;
  baseDailyRateGhs: string | number;
  depositGhs: string | number;
};

export const useBranches = () =>
  useQuery({
    queryKey: queryKeys.branches,
    queryFn: () =>
      apiJson<{ branches: Branch[] }>('/api/branches?page=1&pageSize=100').then(
        (r) => r.branches,
      ),
    staleTime: 5 * 60 * 1000, // branch list barely changes
  });

export const useVehicleTypes = () =>
  useQuery({
    queryKey: queryKeys.vehicleTypes,
    queryFn: () =>
      apiJson<{ vehicleTypes: VehicleType[] }>('/api/vehicle-types?page=1&pageSize=100').then(
        (r) => r.vehicleTypes,
      ),
    staleTime: 5 * 60 * 1000,
  });

// --- Availability / search ---------------------------------------------

export type AvailabilityParams = {
  branchId: string;
  dropoffBranchId?: string;
  vehicleTypeId?: string;
  startDate: string;
  endDate: string;
};

export type AvailableVehicle = {
  vehicle: {
    id: string;
    make: string;
    model: string;
    year: number;
    color: string | null;
    plateNumber: string;
    vehicleType?: { id: string; name: string } | null;
  };
  quote: {
    totalGhs: number;
    baseAmountGhs: number;
    depositGhs: number;
    discountGhs: number;
  };
};

export const useAvailability = (params: AvailabilityParams | null) =>
  useQuery({
    queryKey: queryKeys.availability(params ?? ({} as AvailabilityParams)),
    enabled: params !== null,
    queryFn: () => {
      const search = new URLSearchParams(
        Object.entries(params ?? {}).filter(([, v]) => Boolean(v)) as [string, string][],
      );
      return apiJson<{ vehicles: AvailableVehicle[] }>(`/api/availability?${search}`);
    },
  });

// --- Bookings ----------------------------------------------------------

export type BookingSummary = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  totalGhs: string | number;
  vehicle?: {
    make: string;
    model: string;
    plateNumber: string;
    vehicleType?: { name: string } | null;
  } | null;
};

export const useMyBookings = () =>
  useQuery({
    queryKey: queryKeys.bookings,
    queryFn: () =>
      apiJson<{ bookings: BookingSummary[] }>('/api/bookings?page=1&pageSize=50').then(
        (r) => r.bookings,
      ),
  });

export type BookingDetail = BookingSummary & {
  depositGhs: string | number;
  pickupBranch: Branch | null;
  dropoffBranch: Branch | null;
  payments: {
    id: string;
    status: string;
    method: string;
    amountGhs: string | number;
    createdAt: string;
  }[];
};

export const useBooking = (id: string) =>
  useQuery({
    queryKey: queryKeys.booking(id),
    queryFn: () => apiJson<{ booking: BookingDetail }>(`/api/bookings/${id}`).then((r) => r.booking),
    enabled: Boolean(id),
  });

export const useCreateBooking = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      apiJson<{ booking: { id: string } }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.bookings }),
  });
};

// --- Live tracking -----------------------------------------------------

export type TrackingResponse = {
  vehicle: { id: string; plateNumber: string; make: string; model: string; color: string | null };
  location: {
    latitude: number;
    longitude: number;
    speedKph?: number;
    recordedAt?: string;
    degraded: boolean;
    provider: string;
  };
};

/** Polls while the screen is focused — live position, not a one-shot read. */
export const useTracking = (bookingId: string, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.tracking(bookingId),
    queryFn: () => apiJson<TrackingResponse>(`/api/bookings/${bookingId}/tracking`),
    enabled: enabled && Boolean(bookingId),
    refetchInterval: 15_000,
    retry: false, // a 409 (not ACTIVE) or 503 (provider down) shouldn't retry-storm
  });

// --- Payments ----------------------------------------------------------

export const useStartPayment = () =>
  useMutation({
    mutationFn: (input: { bookingId: string; method: string; momoProvider?: string }) =>
      apiJson<{ authorizationUrl: string; reference: string; amountGhs: number }>(
        '/api/payments',
        { method: 'POST', body: JSON.stringify(input) },
      ),
  });

// --- Loyalty -----------------------------------------------------------

export type LoyaltyResponse = {
  loyalty: { pointsBalance: number; tier: string };
  history: { id: string; points: number; reason: string; createdAt: string }[];
};

export const useLoyalty = () =>
  useQuery({
    queryKey: queryKeys.loyalty,
    queryFn: () => apiJson<LoyaltyResponse>('/api/customers/me/loyalty?page=1&pageSize=50'),
  });

// --- SOS ---------------------------------------------------------------

export type SosResponse = {
  incidentId: string;
  emergencyNumber: string;
  callFirst: boolean;
  headline: string;
  locationCaptured: boolean;
  emergencyContactAlerted: boolean;
};

export const useRaiseSos = () =>
  useMutation({
    mutationFn: (input: { bookingId?: string; lat?: number; lng?: number; note?: string }) =>
      apiJson<SosResponse>('/api/incidents/sos', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  });

// --- Support chat ------------------------------------------------------

export type ConversationSummary = {
  id: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessage: { sender: string; content: string; createdAt: string } | null;
};

export const useConversations = () =>
  useQuery({
    queryKey: queryKeys.conversations,
    queryFn: () =>
      apiJson<{ conversations: ConversationSummary[] }>(
        '/api/support/conversations?page=1&pageSize=50',
      ).then((r) => r.conversations),
  });

export type ConversationMessage = {
  id: string;
  sender: string;
  content: string;
  createdAt: string;
};

export const useConversation = (id: string | null) =>
  useQuery({
    queryKey: queryKeys.conversation(id ?? ''),
    enabled: Boolean(id),
    queryFn: () =>
      apiJson<{ conversationId: string; status: string; messages: ConversationMessage[] }>(
        `/api/support/conversations/${id}`,
      ),
  });

export const useSendChatMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { content: string; conversationId?: string }) =>
      apiJson<{ conversationId: string; reply: string; escalated: boolean }>(
        '/api/support/chat',
        { method: 'POST', body: JSON.stringify(input) },
      ),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      queryClient.invalidateQueries({ queryKey: queryKeys.conversation(data.conversationId) });
    },
  });
};
