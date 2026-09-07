/*
  Warnings:

  - You are about to drop the column `customerId` on the `CustomerTwoFactor` table. All the data in the column will be lost.
  - Added the required column `userId` to the `CustomerTwoFactor` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CustomerTwoFactor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT true,
    "failedVerificationCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" DATETIME,
    CONSTRAINT "CustomerTwoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
-- HAND-EDITED: Prisma generated this as a DROP of `customerId` plus an ADD
-- of `userId`, which would have discarded every enrolled customer's MFA
-- record (the generated INSERT omitted both columns). This is a RENAME —
-- carry the existing values across so enrollments survive the migration.
INSERT INTO "new_CustomerTwoFactor" ("backupCodes", "failedVerificationCount", "id", "lockedUntil", "secret", "verified", "userId") SELECT "backupCodes", "failedVerificationCount", "id", "lockedUntil", "secret", "verified", "customerId" FROM "CustomerTwoFactor";
DROP TABLE "CustomerTwoFactor";
ALTER TABLE "new_CustomerTwoFactor" RENAME TO "CustomerTwoFactor";
CREATE INDEX "CustomerTwoFactor_userId_idx" ON "CustomerTwoFactor"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
