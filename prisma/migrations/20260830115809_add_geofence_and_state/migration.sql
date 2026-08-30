-- CreateTable
CREATE TABLE "Geofence" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "branchId" TEXT,
    "centreLat" REAL,
    "centreLng" REAL,
    "radiusKm" REAL,
    "vertices" JSONB,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Geofence_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GeofenceVehicleState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "geofenceId" TEXT NOT NULL,
    "vehicleId" TEXT NOT NULL,
    "wasInside" BOOLEAN NOT NULL,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "GeofenceVehicleState_geofenceId_fkey" FOREIGN KEY ("geofenceId") REFERENCES "Geofence" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "GeofenceVehicleState_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Geofence_active_idx" ON "Geofence"("active");

-- CreateIndex
CREATE INDEX "Geofence_branchId_idx" ON "Geofence"("branchId");

-- CreateIndex
CREATE INDEX "GeofenceVehicleState_vehicleId_idx" ON "GeofenceVehicleState"("vehicleId");

-- CreateIndex
CREATE UNIQUE INDEX "GeofenceVehicleState_geofenceId_vehicleId_key" ON "GeofenceVehicleState"("geofenceId", "vehicleId");
