-- CreateTable
CREATE TABLE "DepartmentModel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "branchId" TEXT NOT NULL,
    "managerId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DepartmentModel_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DepartmentModel_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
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
    "managerId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Branch_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Branch" ("active", "address", "city", "contactPhone", "country", "createdAt", "ghanaPostGpsCode", "id", "name", "operatingHours", "postalCode", "region", "streetAddress", "updatedAt") SELECT "active", "address", "city", "contactPhone", "country", "createdAt", "ghanaPostGpsCode", "id", "name", "operatingHours", "postalCode", "region", "streetAddress", "updatedAt" FROM "Branch";
DROP TABLE "Branch";
ALTER TABLE "new_Branch" RENAME TO "Branch";
CREATE UNIQUE INDEX "Branch_name_key" ON "Branch"("name");
CREATE UNIQUE INDEX "Branch_managerId_key" ON "Branch"("managerId");
CREATE INDEX "Branch_active_idx" ON "Branch"("active");

CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "firstName" TEXT NOT NULL DEFAULT '',
    "lastName" TEXT NOT NULL DEFAULT '',
    "fullName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "branchId" TEXT,
    "departmentModelId" TEXT,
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
    CONSTRAINT "User_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_departmentModelId_fkey" FOREIGN KEY ("departmentModelId") REFERENCES "DepartmentModel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("active", "branchId", "city", "country", "createdAt", "department", "email", "emailVerified", "failedLoginAttempts", "firstName", "fullName", "id", "image", "lastName", "lockedUntil", "mfaEnabled", "phone", "postalCode", "region", "residentialAddress", "role", "streetAddress", "updatedAt") SELECT "active", "branchId", "city", "country", "createdAt", "department", "email", "emailVerified", "failedLoginAttempts", "firstName", "fullName", "id", "image", "lastName", "lockedUntil", "mfaEnabled", "phone", "postalCode", "region", "residentialAddress", "role", "streetAddress", "updatedAt" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_branchId_idx" ON "User"("branchId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "DepartmentModel_managerId_key" ON "DepartmentModel"("managerId");

-- CreateIndex
CREATE INDEX "DepartmentModel_branchId_idx" ON "DepartmentModel"("branchId");

-- CreateIndex
CREATE UNIQUE INDEX "DepartmentModel_branchId_code_key" ON "DepartmentModel"("branchId", "code");
