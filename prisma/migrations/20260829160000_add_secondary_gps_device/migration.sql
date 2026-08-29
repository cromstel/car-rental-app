-- PRD §6.8: a vehicle can only fail over to the other GPS vendor if that
-- vendor's hardware is fitted. Null means single-vendor.

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN "secondaryGpsProvider" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN "secondaryGpsDeviceId" TEXT;
