-- CreateTable
CREATE TABLE "StaffMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'DIRECT',
    "department" TEXT,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "isResolved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StaffMessage_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StaffMessage_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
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
    "residentialAddress" TEXT,
    "streetAddress" TEXT,
    "postalCode" TEXT,
    "country" TEXT NOT NULL DEFAULT 'Ghana',
    "city" TEXT,
    "region" TEXT,
    "ghanaPostGpsCode" TEXT,
    "idType" TEXT,
    "idNumber" TEXT,
    "idDocumentUrl" TEXT,
    "licenseNumber" TEXT,
    "licenseIssuingAuthority" TEXT,
    "licenseExpiry" DATETIME,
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
INSERT INTO "new_Customer" ("accountType", "blacklistReason", "blacklisted", "city", "country", "createdAt", "dateOfBirth", "email", "emailVerified", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "failedLoginAttempts", "firstName", "fullName", "gender", "ghanaPostGpsCode", "id", "idDocumentUrl", "idNumber", "idType", "image", "lastName", "licenseDocumentUrl", "licenseExpiry", "licenseIssuingAuthority", "licenseNumber", "lockedUntil", "mfaEnabled", "nationality", "phone", "phoneOtpExpiresAt", "phoneOtpHash", "phoneVerified", "postalCode", "region", "residentialAddress", "secondaryPhone", "streetAddress", "updatedAt", "verificationStatus") SELECT "accountType", "blacklistReason", "blacklisted", "city", "country", "createdAt", "dateOfBirth", "email", "emailVerified", "emergencyContactName", "emergencyContactPhone", "emergencyContactRelation", "failedLoginAttempts", "firstName", "fullName", "gender", "ghanaPostGpsCode", "id", "idDocumentUrl", "idNumber", "idType", "image", "lastName", "licenseDocumentUrl", "licenseExpiry", "licenseIssuingAuthority", "licenseNumber", "lockedUntil", "mfaEnabled", "nationality", "phone", "phoneOtpExpiresAt", "phoneOtpHash", "phoneVerified", "postalCode", "region", "residentialAddress", "secondaryPhone", "streetAddress", "updatedAt", "verificationStatus" FROM "Customer";
DROP TABLE "Customer";
ALTER TABLE "new_Customer" RENAME TO "Customer";
CREATE UNIQUE INDEX "Customer_email_key" ON "Customer"("email");
CREATE INDEX "Customer_verificationStatus_idx" ON "Customer"("verificationStatus");
CREATE INDEX "Customer_accountType_idx" ON "Customer"("accountType");
CREATE TABLE "new_CustomerAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "issuer" TEXT NOT NULL DEFAULT 'credential',
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "password" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" DATETIME,
    "refreshTokenExpiresAt" DATETIME,
    "scope" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CustomerAccount_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CustomerAccount" ("accessToken", "accessTokenExpiresAt", "accountId", "createdAt", "customerId", "id", "idToken", "issuer", "password", "providerId", "refreshToken", "refreshTokenExpiresAt", "scope", "updatedAt") SELECT "accessToken", "accessTokenExpiresAt", "accountId", "createdAt", "customerId", "id", "idToken", "issuer", "password", "providerId", "refreshToken", "refreshTokenExpiresAt", "scope", "updatedAt" FROM "CustomerAccount";
DROP TABLE "CustomerAccount";
ALTER TABLE "new_CustomerAccount" RENAME TO "CustomerAccount";
CREATE INDEX "CustomerAccount_customerId_idx" ON "CustomerAccount"("customerId");
CREATE UNIQUE INDEX "CustomerAccount_issuer_accountId_key" ON "CustomerAccount"("issuer", "accountId");
CREATE TABLE "new_StaffAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "issuer" TEXT NOT NULL DEFAULT 'credential',
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "password" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" DATETIME,
    "refreshTokenExpiresAt" DATETIME,
    "scope" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StaffAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_StaffAccount" ("accessToken", "accessTokenExpiresAt", "accountId", "createdAt", "id", "idToken", "issuer", "password", "providerId", "refreshToken", "refreshTokenExpiresAt", "scope", "updatedAt", "userId") SELECT "accessToken", "accessTokenExpiresAt", "accountId", "createdAt", "id", "idToken", "issuer", "password", "providerId", "refreshToken", "refreshTokenExpiresAt", "scope", "updatedAt", "userId" FROM "StaffAccount";
DROP TABLE "StaffAccount";
ALTER TABLE "new_StaffAccount" RENAME TO "StaffAccount";
CREATE INDEX "StaffAccount_userId_idx" ON "StaffAccount"("userId");
CREATE UNIQUE INDEX "StaffAccount_issuer_accountId_key" ON "StaffAccount"("issuer", "accountId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "StaffMessage_senderId_idx" ON "StaffMessage"("senderId");

-- CreateIndex
CREATE INDEX "StaffMessage_recipientId_idx" ON "StaffMessage"("recipientId");

-- CreateIndex
CREATE INDEX "StaffMessage_channel_idx" ON "StaffMessage"("channel");
