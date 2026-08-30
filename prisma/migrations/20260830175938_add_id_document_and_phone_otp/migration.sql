-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "idDocumentUrl" TEXT;
ALTER TABLE "Customer" ADD COLUMN "phoneOtpExpiresAt" DATETIME;
ALTER TABLE "Customer" ADD COLUMN "phoneOtpHash" TEXT;
