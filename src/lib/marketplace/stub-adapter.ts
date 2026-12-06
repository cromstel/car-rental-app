import {
  logOutbound,
  type InboundBookingRequest,
  type MarketplaceAdapter,
  type MarketplaceListingPayload,
  type PublishResult,
} from './contract';

/**
 * The concrete adapter that ships with no partner configured —
 * TODO-CHECKLIST.md §11's "ready-to-connect infrastructure".
 *
 * It performs no HTTP at all: every method logs the exact payload a real
 * adapter would have sent (structured, via lib/logger) and answers success,
 * so the publish flow — feed serialisation, `MarketplaceListing` sync
 * state, inbound webhook handling — is genuinely exercised in every
 * environment and in tests. Swapping in a real partner means writing one
 * class against the same interface, not rewiring the routes.
 */
export class StubMarketplaceAdapter implements MarketplaceAdapter {
  readonly platform = 'stub';

  async publishListing(payload: MarketplaceListingPayload): Promise<PublishResult> {
    logOutbound(this.platform, 'publishListing', payload);
    return { ok: true, externalListingId: `stub-${payload.vehicleId}` };
  }

  async publishAvailability(payload: MarketplaceListingPayload): Promise<PublishResult> {
    logOutbound(this.platform, 'publishAvailability', payload);
    return { ok: true, externalListingId: `stub-${payload.vehicleId}` };
  }

  async unpublishListing(vehicleId: string): Promise<PublishResult> {
    logOutbound(this.platform, 'unpublishListing', { vehicleId });
    return { ok: true };
  }

  async handleInboundBooking(
    request: InboundBookingRequest,
  ): Promise<{ ok: boolean; bookingId?: string; error?: string }> {
    // The stub does not create bookings — that is the route's job, so the
    // eligibility/payment rules stay in ONE place. It only logs what it
    // would have forwarded.
    logOutbound(this.platform, 'handleInboundBooking', {
      partnerReference: request.partnerReference,
      vehicleId: request.vehicleId,
    });
    return { ok: true };
  }
}
