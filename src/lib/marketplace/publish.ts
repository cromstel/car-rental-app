import { prisma } from '@/lib/db/prisma';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';
import {
  getMarketplaceAdapter,
  type ListingSyncStatus,
  type MarketplaceListingPayload,
} from './index';

/**
 * Publish flow — wires `MarketplaceListing` (the model that used to sit
 * dead in the schema) into the adapter layer. TODO-CHECKLIST.md §11.
 *
 * For every publish we UPSERT the `MarketplaceListing` row for
 * (vehicleId, platform) and stamp `externalListingId` / `lastSyncedAt` /
 * `syncStatus`, so the row records real sync state instead of staying
 * PENDING forever. The adapter call itself happens OUTSIDE the
 * transaction (an HTTP call must never hold database locks — same rule
 * as the Paystack call after payment commit), and the row is then updated
 * with the outcome.
 */

/** Record (or refresh) a listing row and return it. */
const upsertListingRow = async (
  tx: PrismaTransactionClient,
  args: { vehicleId: string; platform: string; syncStatus: ListingSyncStatus },
) =>
  tx.marketplaceListing.upsert({
    where: {
      vehicleId_externalPlatform: { vehicleId: args.vehicleId, externalPlatform: args.platform },
    },
    create: {
      vehicleId: args.vehicleId,
      externalPlatform: args.platform,
      syncStatus: args.syncStatus,
    },
    update: { syncStatus: args.syncStatus },
  });

/**
 * Publish one vehicle's listing + availability to the configured adapter,
 * recording the outcome on `MarketplaceListing`. Returns the sync status
 * achieved. Never throws on a partner-side rejection — that is a FAILED
 * sync, recorded, not a 500.
 */
export const publishVehicleListing = async (
  payload: MarketplaceListingPayload,
): Promise<{ syncStatus: ListingSyncStatus; externalListingId?: string; error?: string }> => {
  const adapter = getMarketplaceAdapter();

  // Reserve/refresh the row as PENDING first, so a crashed publish still
  // leaves a visible record rather than no row at all.
  await prisma.$transaction(async (tx) => {
    await upsertListingRow(tx, {
      vehicleId: payload.vehicleId,
      platform: adapter.platform,
      syncStatus: 'PENDING',
    });
  });

  const [listingResult, availabilityResult] = await Promise.all([
    adapter.publishListing(payload),
    adapter.publishAvailability(payload),
  ]);

  const ok = listingResult.ok && availabilityResult.ok;
  const error = listingResult.error ?? availabilityResult.error;
  const externalListingId = listingResult.externalListingId ?? availabilityResult.externalListingId;

  await prisma.marketplaceListing.updateMany({
    where: { vehicleId: payload.vehicleId, externalPlatform: adapter.platform },
    data: {
      syncStatus: ok ? 'SYNCED' : 'FAILED',
      ...(externalListingId ? { externalListingId } : {}),
      ...(ok ? { lastSyncedAt: new Date() } : {}),
      ...(error ? { lastError: error } : {}),
    },
  });

  return { syncStatus: ok ? 'SYNCED' : 'FAILED', externalListingId, error };
};

/**
 * Retract a vehicle from the partner feed (vehicle withdrawn from sale).
 *
 * The listing row is KEPT rather than deleted, and marked FAILED with the
 * reason `unpublished`. Deleting it would lose the record that this vehicle
 * was ever offered to this partner, and marking it SYNCED would say the
 * listing is live when it is not — the row is what an operator reads to
 * answer "is this car on the partner's site?".
 */
export const unpublishVehicleListing = async (vehicleId: string): Promise<void> => {
  const adapter = getMarketplaceAdapter();
  const result = await adapter.unpublishListing(vehicleId);
  await prisma.marketplaceListing.updateMany({
    where: { vehicleId, externalPlatform: adapter.platform },
    data: {
      syncStatus: 'FAILED',
      lastError: result.ok ? 'unpublished' : (result.error ?? 'unpublished'),
    },
  });
};
