-- Better Auth 1.7 keys accounts on (issuer, accountId). Both account tables
-- were missing the column entirely, so sign-in could never match a
-- credential. SQLite cannot add a NOT NULL column without a default nor
-- change a unique index in place, so both tables are rebuilt.

-- RedefineTable
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CustomerAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerId" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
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
INSERT INTO "new_CustomerAccount" ("id","customerId","issuer","providerId","accountId","password","accessToken","refreshToken","idToken","accessTokenExpiresAt","refreshTokenExpiresAt","scope","createdAt","updatedAt")
SELECT "id","customerId",'local:' || "providerId","providerId","accountId","password","accessToken","refreshToken","idToken","accessTokenExpiresAt","refreshTokenExpiresAt","scope","createdAt","updatedAt" FROM "CustomerAccount";
DROP TABLE "CustomerAccount";
ALTER TABLE "new_CustomerAccount" RENAME TO "CustomerAccount";
CREATE UNIQUE INDEX "CustomerAccount_issuer_accountId_key" ON "CustomerAccount"("issuer", "accountId");
CREATE INDEX "CustomerAccount_customerId_idx" ON "CustomerAccount"("customerId");

CREATE TABLE "new_StaffAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "issuer" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "password" TEXT,
    "idToken" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "StaffAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_StaffAccount" ("id","userId","issuer","providerId","accountId","password","idToken","createdAt","updatedAt")
SELECT "id","userId",'local:' || "providerId","providerId","accountId","password","idToken","createdAt","updatedAt" FROM "StaffAccount";
DROP TABLE "StaffAccount";
ALTER TABLE "new_StaffAccount" RENAME TO "StaffAccount";
CREATE UNIQUE INDEX "StaffAccount_issuer_accountId_key" ON "StaffAccount"("issuer", "accountId");
CREATE INDEX "StaffAccount_userId_idx" ON "StaffAccount"("userId");

-- MFA is enforced by requireStaffSession() redirecting to /admin/mfa-setup
-- while this is false. Defaulting it TRUE meant that gate never fired for a
-- newly provisioned account, so every staff member silently skipped
-- enrollment (IMPLEMENT.md §12 — mandatory, non-skippable).
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "branchId" TEXT,
    "email" TEXT NOT NULL,
    "emailVerified" BOOLEAN NOT NULL DEFAULT true,
    "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
    "failedLoginAttempts" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("id","fullName","role","department","branchId","email","emailVerified","mfaEnabled","failedLoginAttempts","lockedUntil","active","createdAt","updatedAt")
SELECT "id","fullName","role","department","branchId","email","emailVerified","mfaEnabled","failedLoginAttempts","lockedUntil","active","createdAt","updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_branchId_idx" ON "User"("branchId");
PRAGMA foreign_keys=ON;
