/*
  Warnings:

  - Added the required column `firstName` to the `Customer` table without a default value. This is not possible if the table is not empty.
  - Added the required column `lastName` to the `Customer` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Incident_status_idx";

-- DropIndex
DROP INDEX "InspectionReport_bookingId_idx";

-- DropIndex
DROP INDEX "MaintenanceLog_vehicleId_idx";

-- AlterTable
ALTER TABLE "StaffAccount" ADD COLUMN "accessToken" TEXT;
ALTER TABLE "StaffAccount" ADD COLUMN "accessTokenExpiresAt" DATETIME;
ALTER TABLE "StaffAccount" ADD COLUMN "refreshToken" TEXT;
ALTER TABLE "StaffAccount" ADD COLUMN "refreshTokenExpiresAt" DATETIME;
ALTER TABLE "StaffAccount" ADD COLUMN "scope" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "image" TEXT;

-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "facebookUrl" TEXT NOT NULL DEFAULT 'https://facebook.com/citcarrentals',
    "instagramUrl" TEXT NOT NULL DEFAULT 'https://instagram.com/citcarrentals',
    "whatsappNumber" TEXT NOT NULL DEFAULT '+233302000000',
    "whatsappMessage" TEXT NOT NULL DEFAULT 'Hello CIT Car Rentals, I would like to inquire about renting a vehicle.',
    "supportPhone" TEXT NOT NULL DEFAULT '+233 (0) 30 200 0000',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@citcarrentals.com',
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountType" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "image" TEXT,
    "dateOfBirth" DATETIME NOT NULL,
    "gender" TEXT,
    "nationality" TEXT,
    "phone" TEXT NOT NULL,
    "secondaryPhone" TEXT,
    "email" TEXT NOT NULL,
    "residentialAddress" TEXT NOT NULL,
    "city" TEXT,
    "region" TEXT,
    "ghanaPostGpsCode" TEXT NOT NULL,
    "idType" TEXT NOT NULL,
    "idNumber" TEXT NOT NULL,
    "idDocumentUrl" TEXT,
    "licenseNumber" TEXT NOT NULL,
    "licenseIssuingAuthority" TEXT,
    "licenseExpiry" DATETIME NOT NULL,
    "licenseDocumentUrl" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "blacklisted" BOOLEAN NOT NULL DEFAULT false,
    "blacklistReason" TEXT,
    "emergencyContactName" TEXT,
    "emergencyContactPhone" TEXT,
    "emergencyContactRelation" TEXT,
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
    "phoneOtpHash" TEXT,
    "phoneOtpExpiresAt" DATETIME,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Customer" ("accountType", "blacklistReason", "blacklisted", "city", "createdAt", "dateOfBirth", "email", "emailVerified", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "failedLoginAttempts", "fullName", "gender", "ghanaPostGpsCode", "id", "idDocumentUrl", "idNumber", "idType", "licenseDocumentUrl", "licenseExpiry", "licenseIssuingAuthority", "licenseNumber", "lockedUntil", "mfaEnabled", "nationality", "phone", "phoneOtpExpiresAt", "phoneOtpHash", "phoneVerified", "region", "residentialAddress", "secondaryPhone", "updatedAt", "verificationStatus") SELECT "accountType", "blacklistReason", "blacklisted", "city", "createdAt", "dateOfBirth", "email", "emailVerified", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "failedLoginAttempts", "fullName", "gender", "ghanaPostGpsCode", "id", "idDocumentUrl", "idNumber", "idType", "licenseDocumentUrl", "licenseExpiry", "licenseIssuingAuthority", "licenseNumber", "lockedUntil", "mfaEnabled", "nationality", "phone", "phoneOtpExpiresAt", "phoneOtpHash", "phoneVerified", "region", "residentialAddress", "secondaryPhone", "updatedAt", "verificationStatus" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");
CREATE INDEX "Customer_verificationStatus_idx" ON "Customer"("verificationStatus");
CREATE INDEX "Customer_accountType_idx" ON "Customer"("accountType");
CREATE TABLE "new_VerificationRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "documentType" TEXT NOT NULL DEFAULT 'N/A',
    "provider" TEXT NOT NULL DEFAULT 'SMILE_ID',
    "result" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL,
    "rawResponse" TEXT,
    "reviewedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VerificationRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_VerificationRecord" ("createdAt", "customerId", "documentType", "id", "provider", "result", "reviewedById", "status") SELECT "createdAt", "customerId", "documentType", "id", "provider", "result", "reviewedById", "status" FROM "VerificationRecord";
DROP TABLE "VerificationRecord";
ALTER TABLE "new_VerificationRecord" RENAME TO "VerificationRecord";
CREATE INDEX "VerificationRecord_customerId_idx" ON "VerificationRecord"("customerId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Incident_status_createdAt_idx" ON "Incident"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Incident_type_status_idx" ON "Incident"("type", "status");

-- CreateIndex
CREATE INDEX "InspectionReport_vehicleId_stage_idx" ON "InspectionReport"("vehicleId", "stage");

-- CreateIndex
CREATE INDEX "InspectionReport_inspectedById_createdAt_idx" ON "InspectionReport"("inspectedById", "createdAt");

-- CreateIndex
CREATE INDEX "InspectionReport_discrepancyFlagged_stage_idx" ON "InspectionReport"("discrepancyFlagged", "stage");

-- CreateIndex
CREATE INDEX "MaintenanceLog_vehicleId_performedAt_idx" ON "MaintenanceLog"("vehicleId", "performedAt");

-- CreateIndex
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Payment_paystackReference_idx" ON "Payment"("paystackReference");
