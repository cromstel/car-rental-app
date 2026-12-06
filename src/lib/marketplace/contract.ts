import { getLogger } from '@/lib/logger';

/**
 * The marketplace CONTRACT — the types and the adapter interface that
 * define what a fleet partner must implement. TODO-CHECKLIST.md §11
 * (PRD §6.12).
 *
 * WHY THIS IS ITS OWN MODULE. `index.ts` holds the adapter registry and
 * the stub; the stub implements the interface defined here, so if the
 * interface lived in `index.ts` the stub would have to import the module
 * that imports it — a dependency cycle (ESLint's `import/no-cycle`). The
 * contract is the part that has no dependencies, so it lives alone and
 * both sides depend on it instead of on each other.
 *
 * NO PARTNER IS CONFIRMED YET. This is the ready-to-connect
 * infrastructure the checklist asks for, not a named integration: the
 * `MarketplaceAdapter` interface below is the deliverable, and the only
 * concrete implementation shipped is a stub that logs what it WOULD send,
 * so the whole layer is exercisable end-to-end without a partner.
 *
 * When a partner is confirmed, the work is:
 *   1. implement `MarketplaceAdapter` against that partner's real API
 *      (payload shapes, auth, retries — see each method's doc),
 *   2. register it in `getMarketplaceAdapter` (`index.ts`),
 *   3. point `MARKETPLACE_PARTNER_API_KEYS` / `MARKETPLACE_WEBHOOK_SECRET`
 *      at the partner's credentials.
 * Nothing else in the app should need to change: the API routes under
 * `src/app/api/marketplace/` talk only to the interface.
 *
 * Deliberately NOT modelled here (business decisions CIT has not made —
 * see TODO-CHECKLIST.md §11): any partner name, commission rate,
 * partner-specific fee, or payout model. Marketplace bookings are priced
 * by the SAME `quoteRental` as direct bookings until CIT says otherwise.
 */

/** The channel a listing is published to. Free-form string, NOT an enum:
 * the set of partners is exactly the thing that is not decided yet, and a
 * new partner must not require a schema change to onboard. */
export type MarketplacePlatform = string;

export type ListingSyncStatus = 'PENDING' | 'SYNCED' | 'FAILED';

/** One vehicle's availability + pricing, as published to a partner. */
export type MarketplaceListingPayload = {
  /** CIT's vehicle id — the correlation key for inbound bookings. */
  vehicleId: string;
  make: string;
  model: string;
  year: number;
  plateNumber: string;
  vehicleType: string;
  branchId: string;
  branchName: string;
  /** The window this payload describes. */
  period: { startDate: string; endDate: string };
  /** Full server-computed price breakdown (GHS). Never partner-supplied. */
  pricing: {
    days: number;
    subtotalGhs: number;
    discountGhs: number;
    oneWayFeeGhs: number;
    totalTaxGhs: number;
    totalGhs: number;
    depositGhs: number;
    totalDueAtBookingGhs: number;
  };
};

/** Result of a publish attempt, recorded on `MarketplaceListing`. */
export type PublishResult = {
  ok: boolean;
  /** The partner's own listing id, when the publish created one. */
  externalListingId?: string;
  error?: string;
};

/** A booking request arriving from a partner — see inbound.ts for the
 * wire schema and validation. */
export type InboundBookingRequest = {
  /** Partner-assigned id; the idempotency key for retries. */
  partnerReference: string;
  vehicleId: string;
  pickupBranchId: string;
  dropoffBranchId: string;
  startDate: Date;
  endDate: Date;
  customerId: string;
  paymentMethod: 'CARD' | 'CASH' | 'MOMO' | 'INVOICE' | 'BANK_TRANSFER';
  /** Partner-side customer contact, echoed back on the booking response. */
  customerEmail?: string;
  customerPhone?: string;
};

/**
 * Provider-neutral adapter interface. Every method is async because a real
 * adapter performs HTTP; the stub resolves immediately after logging.
 *
 * Error handling contract: adapters must NOT throw on a rejected publish —
 * they return `{ ok: false, error }` so the caller can record `FAILED` on
 * the listing row and keep serving. Throwing is reserved for transport-
 * level faults the caller should retry.
 */
export interface MarketplaceAdapter {
  /** Stable identifier of the platform this adapter publishes to. */
  readonly platform: MarketplacePlatform;

  /** Create or update the partner-side listing for one vehicle. */
  publishListing(payload: MarketplaceListingPayload): Promise<PublishResult>;

  /** Push a fresh availability + pricing snapshot for one vehicle. */
  publishAvailability(payload: MarketplaceListingPayload): Promise<PublishResult>;

  /** Retract a listing (vehicle pulled from the partner feed). */
  unpublishListing(vehicleId: string): Promise<PublishResult>;

  /**
   * Handle an inbound booking webhook body (already signature-verified
   * and schema-validated by the route); returns the partner-visible
   * outcome. Adapters must be idempotent on `partnerReference`.
   *
   * NOTE: the inbound ROUTE does not create the booking itself — it calls
   * `lib/booking/create-booking.ts`, which is the single implementation of
   * the eligibility/credit/availability rules (so a partner booking cannot
   * bypass KYC). This adapter hook is the place a partner-specific step
   * goes — notifying the partner's own system that CIT accepted the
   * booking, for example — and it must be idempotent on
   * `partnerReference`, because a partner retrying its webhook will reach
   * it again.
   */
  handleInboundBooking(
    request: InboundBookingRequest,
  ): Promise<{ ok: boolean; bookingId?: string; error?: string }>;
}

/** Log-and-return helper shared by stub and future adapters. */
export const logOutbound = (
  platform: MarketplacePlatform,
  operation: string,
  payload: unknown,
): void => {
  // Structured log, never console.log (CLAUDE.md conventions); the payload
  // is logged at debug in dev and is the audit trail of what we WOULD have
  // sent to a partner.
  getLogger().debug({ platform, operation, payload }, 'marketplace outbound (stub)');
};
