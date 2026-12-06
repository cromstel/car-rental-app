import type { RentalQuote } from '@/lib/pricing';
import type { MarketplaceListingPayload } from './contract';

/**
 * Pure serialisation for the partner-facing availability/pricing feed —
 * TODO-CHECKLIST.md §11. No Prisma, no I/O, so it is unit-tested directly
 * (tests/unit/marketplace-feed.test.ts), the same discipline as
 * lib/pricing and lib/booking.
 *
 * SECURITY: the feed is only served behind the partner API key
 * (`GET /api/marketplace/availability`), but the serialiser is still
 * deliberately minimal — it emits ONLY what a partner needs to sell a
 * rental (vehicle identity, branch, window, price). Customer data, GPS
 * device ids, insurance refs and internal notes never enter this module.
 */

/** The subset of a Vehicle row the feed serialiser reads. */
export type FeedVehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  plateNumber: string;
  branchId: string;
  vehicleType: { name: string };
  branch: { name: string };
};

export type FeedPeriod = { startDate: Date; endDate: Date };

/** Serialise one vehicle + computed quote into the partner payload. */
export const toListingPayload = (
  vehicle: FeedVehicle,
  period: FeedPeriod,
  quote: RentalQuote,
): MarketplaceListingPayload => ({
  vehicleId: vehicle.id,
  make: vehicle.make,
  model: vehicle.model,
  year: vehicle.year,
  plateNumber: vehicle.plateNumber,
  vehicleType: vehicle.vehicleType.name,
  branchId: vehicle.branchId,
  branchName: vehicle.branch.name,
  period: {
    startDate: period.startDate.toISOString(),
    endDate: period.endDate.toISOString(),
  },
  pricing: {
    days: quote.days,
    subtotalGhs: quote.subtotalGhs,
    discountGhs: quote.discountGhs,
    oneWayFeeGhs: quote.oneWayFeeGhs,
    totalTaxGhs: quote.totalTaxGhs,
    totalGhs: quote.totalGhs,
    depositGhs: quote.depositGhs,
    totalDueAtBookingGhs: quote.totalDueAtBookingGhs,
  },
});

/** The envelope every feed page is wrapped in. */
export type AvailabilityFeedPage = {
  data: MarketplaceListingPayload[];
  page: number;
  pageSize: number;
  total: number;
  /** ISO timestamp of the snapshot, so partners can detect staleness. */
  generatedAt: string;
};

export const toFeedPage = (
  items: MarketplaceListingPayload[],
  { page, pageSize, total }: { page: number; pageSize: number; total: number },
  now: Date = new Date(),
): AvailabilityFeedPage => ({
  data: items,
  page,
  pageSize,
  total,
  generatedAt: now.toISOString(),
});
