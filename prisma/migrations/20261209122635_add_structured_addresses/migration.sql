-- AlterTable
ALTER TABLE "CorporateProfile" ADD COLUMN "billingAddress" TEXT;
ALTER TABLE "CorporateProfile" ADD COLUMN "billingCity" TEXT;
ALTER TABLE "CorporateProfile" ADD COLUMN "billingCountry" TEXT;
ALTER TABLE "CorporateProfile" ADD COLUMN "billingPostalCode" TEXT;
ALTER TABLE "CorporateProfile" ADD COLUMN "billingRegion" TEXT;
ALTER TABLE "CorporateProfile" ADD COLUMN "billingStreet" TEXT;

-- AlterTable
ALTER TABLE "InspectionReport" ADD COLUMN "fuelConsumedLitres" REAL;
ALTER TABLE "InspectionReport" ADD COLUMN "fuelCostGhs" DECIMAL;
ALTER TABLE "InspectionReport" ADD COLUMN "fuelLitres" REAL;
ALTER TABLE "InspectionReport" ADD COLUMN "fuelShortfallLitres" REAL;

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN "fuelLevel" TEXT;
ALTER TABLE "Vehicle" ADD COLUMN "fuelTankCapacityLitres" REAL;

-- CreateTable
CREATE TABLE "NewsletterSubscriber" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "FuelRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vehicleId" TEXT NOT NULL,
    "bookingId" TEXT,
    "litres" DECIMAL NOT NULL,
    "costGhs" DECIMAL NOT NULL,
    "costPerLitreGhs" DECIMAL NOT NULL,
    "fuelType" TEXT,
    "odometerKm" INTEGER,
    "reason" TEXT NOT NULL DEFAULT 'PREP',
    "notes" TEXT,
    "performedById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FuelRecord_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FuelRecord_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "country" TEXT NOT NULL DEFAULT 'Ghana',
    "role" TEXT NOT NULL DEFAULT 'Customer',
    "comment" TEXT NOT NULL,
    "approved" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Branch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "streetAddress" TEXT,
    "postalCode" TEXT,
    "region" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Ghana',
    "ghanaPostGpsCode" TEXT NOT NULL,
    "contactPhone" TEXT,
    "operatingHours" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Branch" ("active", "address", "city", "contactPhone", "createdAt", "ghanaPostGpsCode", "id", "name", "operatingHours", "updatedAt") SELECT "active", "address", "city", "contactPhone", "createdAt", "ghanaPostGpsCode", "id", "name", "operatingHours", "updatedAt" FROM "Branch";
DROP TABLE "Branch";
ALTER TABLE "new_Branch" RENAME TO "Branch";
CREATE UNIQUE INDEX "Branch_name_key" ON "Branch"("name");
CREATE INDEX "Branch_active_idx" ON "Branch"("active");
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
    "streetAddress" TEXT,
    "postalCode" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Ghana',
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
INSERT INTO "new_Customer" ("accountType", "blacklistReason", "blacklisted", "city", "createdAt", "dateOfBirth", "email", "emailVerified", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "failedLoginAttempts", "firstName", "fullName", "gender", "ghanaPostGpsCode", "id", "idDocumentUrl", "idNumber", "idType", "image", "lastName", "licenseDocumentUrl", "licenseExpiry", "licenseIssuingAuthority", "licenseNumber", "lockedUntil", "mfaEnabled", "nationality", "phone", "phoneOtpExpiresAt", "phoneOtpHash", "phoneVerified", "region", "residentialAddress", "secondaryPhone", "updatedAt", "verificationStatus") SELECT "accountType", "blacklistReason", "blacklisted", "city", "createdAt", "dateOfBirth", "email", "emailVerified", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "failedLoginAttempts", "firstName", "fullName", "gender", "ghanaPostGpsCode", "id", "idDocumentUrl", "idNumber", "idType", "image", "lastName", "licenseDocumentUrl", "licenseExpiry", "licenseIssuingAuthority", "licenseNumber", "lockedUntil", "mfaEnabled", "nationality", "phone", "phoneOtpExpiresAt", "phoneOtpHash", "phoneVerified", "region", "residentialAddress", "secondaryPhone", "updatedAt", "verificationStatus" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");
CREATE INDEX "Customer_verificationStatus_idx" ON "Customer"("verificationStatus");
CREATE INDEX "Customer_accountType_idx" ON "Customer"("accountType");
CREATE TABLE "new_MarketplaceListing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vehicleId" TEXT NOT NULL,
    "externalPlatform" TEXT NOT NULL,
    "syncStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "externalListingId" TEXT,
    "lastSyncedAt" DATETIME,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MarketplaceListing_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_MarketplaceListing" ("createdAt", "externalListingId", "externalPlatform", "id", "lastError", "lastSyncedAt", "syncStatus", "updatedAt", "vehicleId") SELECT "createdAt", "externalListingId", "externalPlatform", "id", "lastError", "lastSyncedAt", "syncStatus", "updatedAt", "vehicleId" FROM "MarketplaceListing";
DROP TABLE "MarketplaceListing";
ALTER TABLE "new_MarketplaceListing" RENAME TO "MarketplaceListing";
CREATE INDEX "MarketplaceListing_vehicleId_idx" ON "MarketplaceListing"("vehicleId");
CREATE UNIQUE INDEX "MarketplaceListing_vehicleId_externalPlatform_key" ON "MarketplaceListing"("vehicleId", "externalPlatform");
CREATE TABLE "new_SiteSettings" (
    "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
    "facebookUrl" TEXT NOT NULL DEFAULT 'https://facebook.com/citcarrentals',
    "instagramUrl" TEXT NOT NULL DEFAULT 'https://instagram.com/citcarrentals',
    "whatsappNumber" TEXT NOT NULL DEFAULT '+233302000000',
    "whatsappMessage" TEXT NOT NULL DEFAULT 'Hello CIT Car Rentals, I would like to inquire about renting a vehicle.',
    "supportPhone" TEXT NOT NULL DEFAULT '+233 (0) 30 200 0000',
    "supportEmail" TEXT NOT NULL DEFAULT 'support@citcarrentals.com',
    "aiModel" TEXT NOT NULL DEFAULT 'deepseek/deepseek-r1:free',
    "aiProvider" TEXT NOT NULL DEFAULT 'openrouter',
    "ceoPhotoUrl" TEXT NOT NULL DEFAULT '/assets/teams/kwame-mensah.webp',
    "ctoPhotoUrl" TEXT NOT NULL DEFAULT '/assets/teams/abena-serwaa.webp',
    "fleetHeadPhotoUrl" TEXT NOT NULL DEFAULT '/assets/teams/kofi-boateng.webp',
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_SiteSettings" ("facebookUrl", "id", "instagramUrl", "supportEmail", "supportPhone", "updatedAt", "whatsappMessage", "whatsappNumber") SELECT "facebookUrl", "id", "instagramUrl", "supportEmail", "supportPhone", "updatedAt", "whatsappMessage", "whatsappNumber" FROM "SiteSettings";
DROP TABLE "SiteSettings";
ALTER TABLE "new_SiteSettings" RENAME TO "SiteSettings";
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "firstName" TEXT NOT NULL DEFAULT '',
    "lastName" TEXT NOT NULL DEFAULT '',
    "fullName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "branchId" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "residentialAddress" TEXT,
    "streetAddress" TEXT,
    "postalCode" TEXT,
    "city" TEXT,
    "region" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Ghana',
    "image" TEXT,
    "emailVerified" BOOLEAN NOT NULL DEFAULT true,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("active", "branchId", "createdAt", "department", "email", "emailVerified", "failedLoginAttempts", "fullName", "id", "image", "lockedUntil", "mfaEnabled", "role", "updatedAt") SELECT "active", "branchId", "createdAt", "department", "email", "emailVerified", "failedLoginAttempts", "fullName", "id", "image", "lockedUntil", "mfaEnabled", "role", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_branchId_idx" ON "User"("branchId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_active_idx" ON "NewsletterSubscriber"("active");

-- CreateIndex
CREATE INDEX "NewsletterSubscriber_createdAt_idx" ON "NewsletterSubscriber"("createdAt");

-- CreateIndex
CREATE INDEX "FuelRecord_vehicleId_createdAt_idx" ON "FuelRecord"("vehicleId", "createdAt");

-- CreateIndex
CREATE INDEX "FuelRecord_bookingId_idx" ON "FuelRecord"("bookingId");

-- CreateIndex
CREATE INDEX "FuelRecord_createdAt_idx" ON "FuelRecord"("createdAt");

-- CreateIndex
CREATE INDEX "Review_approved_idx" ON "Review"("approved");

-- CreateIndex
CREATE INDEX "Review_createdAt_idx" ON "Review"("createdAt");
