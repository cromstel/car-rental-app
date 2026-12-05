import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RentalQuote } from '@shared/pricing';
import type { CreateBookingInput } from '@shared/types/booking';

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
 * **Response types mirror the route handlers in src/app/api, and the way to
 * keep them honest is to import the server's own types rather than restate
 * them.** An earlier revision of this file hand-wrote every shape from the
 * route's presumed behaviour; it type-checked perfectly and was wrong in
 * five places (it read `data.vehicles` from a route that returns `results`,
 * declared quote fields that don't exist, and typed the tracking payload
 * with invented `latitude`/`longitude` keys). Nothing catches that — the
 * types were the only spec, and they were fiction. So `RentalQuote` and
 * `CreateBookingInput` come from the shared aliases, and anything that
 * genuinely can't be imported (because it's assembled inline in a handler)
 * carries a comment naming the route it mirrors.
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

/** Full `model Branch` row — GET /api/branches applies no `select`. */
export type Branch = {
  id: string;
  name: string;
  city: string;
  address: string;
  ghanaPostGpsCode: string;
  contactPhone: string | null;
  operatingHours: string;
  active: boolean;
};

/** The 4-field subset GET /api/bookings/[id] resolves branches down to. */
export type BranchRef = Pick<Branch, 'id' | 'name' | 'city' | 'ghanaPostGpsCode'>;

export type VehicleType = {
  id: string;
  name: string;
  baseDailyRateGhs: string;
  depositGhs: string;
  weekendMultiplier: string;
  holidayMultiplier: string;
  discountTiers: { id: string; minDays: number; discountPct: string }[];
};

export const useBranches = () =>
  useQuery({
    queryKey: queryKeys.branches,
    queryFn: () =>
      apiJson<{ branches: Branch[] }>('/api/branches?page=1&pageSize=100').then((r) =>
        // The route returns inactive branches too (no `where` clause) — a
        // customer must never be offered a pickup point that is closed.
        r.branches.filter((branch) => branch.active),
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

/**
 * Dates are date-only ISO strings (`YYYY-MM-DD`), never `Date` objects.
 * `availabilitySearchSchema` coerces with `z.coerce.date()`, so a
 * stringified `Date` ("Mon Sep 08 2026 00:00:00 GMT+0000") does parse — but
 * in the SERVER's local time, which silently shifts a Ghana customer
 * searching near midnight onto the wrong day.
 */
export type AvailabilityParams = {
  branchId: string;
  dropoffBranchId?: string;
  vehicleTypeId?: string;
  startDate: string;
  endDate: string;
};

/** Mirrors the hand-built `results[]` entry in src/app/api/availability/route.ts. */
export type AvailableVehicle = {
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

export type AvailabilityResponse = {
  results: AvailableVehicle[];
  totalAvailable: number;
  totalInFleet: number;
  searchedPeriod: { startDate: string; endDate: string };
};

export const useAvailability = (params: AvailabilityParams | null) =>
  useQuery({
    queryKey: queryKeys.availability(params ?? ({} as AvailabilityParams)),
    enabled: params !== null,
    // Availability is time-sensitive — never serve it stale (same policy as
    // the web app's src/hooks/useAvailability.ts).
    staleTime: 0,
    gcTime: 60 * 1000,
    queryFn: () => {
      const search = new URLSearchParams();
      search.set('branchId', params!.branchId);
      search.set('startDate', params!.startDate);
      search.set('endDate', params!.endDate);
      if (params!.dropoffBranchId) search.set('dropoffBranchId', params!.dropoffBranchId);
      if (params!.vehicleTypeId) search.set('vehicleTypeId', params!.vehicleTypeId);
      return apiJson<AvailabilityResponse>(`/api/availability?${search.toString()}`);
    },
  });

// --- Bookings ----------------------------------------------------------

/**
 * Prisma `Decimal` columns serialize as scale-padded STRINGS ("1234.5600"),
 * unlike `RentalQuote`'s fields, which are real numbers computed in TS.
 * Both representations of the same price breakdown reach this app — always
 * render money through `ghs()` in @/lib/format.
 */
export type BookingSummary = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  addOns: string | null; // JSON-encoded STRING, needs JSON.parse — see parseAddOns
  baseAmountGhs: string;
  discountGhs: string;
  depositGhs: string;
  oneWayFeeGhs: string;
  vatGhs: string;
  nhilGhs: string;
  getfundGhs: string;
  totalGhs: string;
  pickupBranchId: string;
  dropoffBranchId: string;
  vehicle: {
    id: string;
    make: string;
    model: string;
    year: number;
    color: string;
    plateNumber: string;
    photos: unknown;
    vehicleType: { id: string; name: string } | null;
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
  pickupBranch: BranchRef | null;
  dropoffBranch: BranchRef | null;
  payments: {
    id: string;
    status: string;
    method: 'CARD' | 'CASH' | 'MOMO' | 'INVOICE';
    amountGhs: string;
    createdAt: string;
  }[];
};

export const useBooking = (id: string) =>
  useQuery({
    queryKey: queryKeys.booking(id),
    queryFn: () =>
      apiJson<{ booking: BookingDetail }>(`/api/bookings/${id}`).then((r) => r.booking),
    enabled: Boolean(id),
  });

/**
 * `addOns` is stored as a JSON-encoded string (the route does
 * `JSON.stringify(addOns)`), is nullable, and is absent entirely when the
 * booking was created without any. Parsing it defensively in one place
 * keeps that from being re-derived on every screen that shows a booking.
 */
export const parseAddOns = (
  addOns: string | null,
): { childSeat: boolean; additionalDriver: boolean; insuranceUpgrade: boolean } => {
  const empty = { childSeat: false, additionalDriver: false, insuranceUpgrade: false };
  if (!addOns) return empty;
  try {
    return { ...empty, ...(JSON.parse(addOns) as Partial<typeof empty>) };
  } catch {
    return empty;
  }
};

export const useCreateBooking = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // Refusals throw BookingRefusedError (carrying `issues[]`) from apiJson —
    // the caller shows every reason, not just the first line.
    mutationFn: (input: CreateBookingInput) =>
      apiJson<{ booking: BookingSummary; quote: RentalQuote }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
    },
  });
};

// --- Live tracking -----------------------------------------------------

/** Mirrors src/app/api/bookings/[id]/tracking/route.ts + VehicleLocation. */
export type TrackingResponse = {
  booking: { id: string; status: string; startDate: string; endDate: string };
  vehicle: { id: string; plateNumber: string; make: string; model: string; color: string };
  location: {
    vehicleId: string;
    lat: number;
    lng: number;
    speedKph: number | null;
    timestamp: string;
    /** Primary GPS vendor is down and this fix came from the fallback. */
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

/**
 * Only CARD and MOMO are payable online — the route rejects CASH (settled at
 * the branch) and INVOICE (corporate billing) with a 400.
 *
 * `momoNumber` is NOT optional for MoMo: `initiatePaymentSchema` refines that
 * MOMO requires both it and `momoProvider`. Omitting it — as an earlier
 * revision of this type did — makes every Mobile Money payment fail
 * validation before it reaches Paystack.
 */
export type StartPaymentInput =
  | { bookingId: string; method: 'CARD' }
  | {
      bookingId: string;
      method: 'MOMO';
      momoProvider: 'MTN' | 'AIRTELTIGO' | 'TELECEL';
      momoNumber: string;
    };

export type StartPaymentResponse = {
  paymentId: string;
  authorizationUrl: string;
  reference: string;
  amountGhs: number;
};

export const useStartPayment = () =>
  useMutation({
    mutationFn: (input: StartPaymentInput) =>
      apiJson<StartPaymentResponse>('/api/payments', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  });

// --- Loyalty -----------------------------------------------------------

export type LoyaltyResponse = {
  loyalty: { pointsBalance: number; tier: string };
  history: { id: string; points: number; reason: string; createdAt: string }[];
  total: number;
};

export const useLoyalty = () =>
  useQuery({
    queryKey: queryKeys.loyalty,
    queryFn: () => apiJson<LoyaltyResponse>('/api/customers/me/loyalty?page=1&pageSize=50'),
  });

// --- Profile -----------------------------------------------------------

/** The deliberately narrow `select` in src/app/api/customers/me/route.ts. */
export type MeResponse = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  idType: string;
  idDocumentUrl: string | null;
  licenseDocumentUrl: string | null;
  licenseExpiry: string;
};

export const useMe = () =>
  useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiJson<{ customer: MeResponse }>('/api/customers/me').then((r) => r.customer),
  });

/**
 * Phone verification, reachable from the profile screen.
 *
 * Present because `POST /api/bookings` refuses with `PHONE_NOT_VERIFIED`
 * among its eligibility codes, and the screen those refusals send the
 * customer to has to be able to actually resolve them — showing "phone not
 * verified" with no way to fix it just moves the dead end.
 */
export const useSendPhoneOtp = () =>
  useMutation({
    mutationFn: () =>
      apiJson<{ sent: true }>('/api/customers/me/phone/send-otp', { method: 'POST' }),
  });

export const useVerifyPhoneOtp = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      apiJson<{ verified: true }>('/api/customers/me/phone/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ code }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.me }),
  });
};

// --- Push notifications ------------------------------------------------

/**
 * Register / deregister this device for push notifications.
 *
 * Mirrors src/app/api/customers/me/push-token/route.ts. The customer is
 * derived from the session server-side, so neither call carries an id.
 */
export const useRegisterPushToken = () =>
  useMutation({
    mutationFn: (input: { token: string; platform: 'ANDROID' | 'IOS' }) =>
      apiJson<{ device: { id: string; token: string; platform: string } }>(
        '/api/customers/me/push-token',
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      ),
  });

export const useUnregisterPushToken = () =>
  useMutation({
    mutationFn: (token: string) =>
      apiJson<{ removed: number }>('/api/customers/me/push-token', {
        method: 'DELETE',
        body: JSON.stringify({ token }),
      }),
  });

// --- SOS ---------------------------------------------------------------

export type SosResponse = {
  incidentId: string;
  /** True when this folded into an already-open alert instead of raising a new one. */
  merged: boolean;
  emergencyNumber: string | null;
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
  sender: 'CUSTOMER' | 'AI_AGENT' | 'STAFF';
  content: string;
  createdAt: string;
};

export const useConversation = (id: string | null) =>
  useQuery({
    queryKey: queryKeys.conversation(id ?? ''),
    enabled: Boolean(id),
    queryFn: () =>
      apiJson<{
        conversationId: string;
        status: string;
        messages: ConversationMessage[];
        /** True once a staff member has taken the thread over — the server
         * is the only source of this flag. */
        takenOver?: boolean;
      }>(`/api/support/conversations/${id}`),
  });

/**
 * Sends a message AND creates the conversation on first use — there is no
 * POST on /api/support/conversations. Omit `conversationId` to start a new
 * thread and adopt the id the server returns.
 */
export const useSendChatMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { content: string; conversationId?: string }) =>
      apiJson<{ conversationId: string; reply: string; escalated: boolean }>('/api/support/chat', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.conversations });
      queryClient.invalidateQueries({ queryKey: queryKeys.conversation(data.conversationId) });
    },
  });
};
