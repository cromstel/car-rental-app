/**
 * Shared interface both GPS vendor modules implement — IMPLEMENT.md §6.
 * The rest of the app only ever talks to lib/gps/index.ts (the routing
 * layer); nothing calls lib/gps/cartrack or lib/gps/tramigo directly.
 */

export type VehicleLocation = {
  vehicleId: string;
  lat: number;
  lng: number;
  speedKph: number | null;
  timestamp: Date;
};

export type GeofenceAlert = {
  vehicleId: string;
  breached: boolean;
  lat: number;
  lng: number;
  timestamp: Date;
};

export type ProviderHealth = { healthy: boolean; checkedAt: Date; latencyMs: number | null };

export type GpsProviderClient = {
  getVehicleLocation: (gpsDeviceId: string) => Promise<VehicleLocation>;
  triggerImmobilization: (gpsDeviceId: string) => Promise<{ success: boolean }>;
  subscribeToGeofenceAlerts: (
    gpsDeviceId: string,
    onAlert: (alert: GeofenceAlert) => void,
  ) => Promise<() => void>; // returns an unsubscribe function
  checkHealth: () => Promise<ProviderHealth>;
};
