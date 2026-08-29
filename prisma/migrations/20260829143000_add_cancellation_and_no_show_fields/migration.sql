-- AlterTable
ALTER TABLE "Booking" ADD COLUMN "customerContactedAt" DATETIME;

-- AlterTable
ALTER TABLE "CancellationRecord" ADD COLUMN "cancelledById" TEXT;
ALTER TABLE "CancellationRecord" ADD COLUMN "feeGhs" DECIMAL NOT NULL DEFAULT 0;
ALTER TABLE "CancellationRecord" ADD COLUMN "initiatedBy" TEXT NOT NULL DEFAULT 'CUSTOMER';
ALTER TABLE "CancellationRecord" ADD COLUMN "outstandingFeeGhs" DECIMAL NOT NULL DEFAULT 0;
ALTER TABLE "CancellationRecord" ADD COLUMN "refundRoute" TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE "CancellationRecord" ADD COLUMN "refundStatus" TEXT NOT NULL DEFAULT 'PENDING';
