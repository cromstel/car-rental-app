-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "marketplacePartnerReference" TEXT;

-- AlterTable
ALTER TABLE "MarketplaceListing" ADD COLUMN "externalListingId" TEXT;
ALTER TABLE "MarketplaceListing" ADD COLUMN "lastSyncedAt" DATETIME;
ALTER TABLE "MarketplaceListing" ADD COLUMN "lastError" TEXT;

-- The sync state is what makes a listing row a record of a real sync rather
-- than a row that sits at PENDING forever.
ALTER TABLE "MarketplaceListing" ADD COLUMN "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "Booking_marketplacePartnerReference_key" ON "Booking"("marketplacePartnerReference");

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceListing_vehicleId_externalPlatform_key" ON "MarketplaceListing"("vehicleId", "externalPlatform");
