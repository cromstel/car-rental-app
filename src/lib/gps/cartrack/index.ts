import type { GpsProviderClient } from '@/lib/gps/types';

/**
 * Cartrack integration — PRD §6.8, IMPLEMENT.md §6. Confirmed vendor;
 * Rental & Leasing fleet product (Start Prevent immobilization, live GPS,
 * remote odometer, cross-branch return support, geofencing, predictive
 * maintenance). Never called directly outside lib/gps/index.ts.
 *
 * NOT YET WIRED TO CARTRACK'S REAL API — no network access to any
 * third-party vendor from the environment this was scaffolded in
 * (PROGRESS.md). Replace the TODOs below with real calls per Cartrack's
 * current partner API docs; keep the `GpsProviderClient` shape so
 * lib/gps/index.ts's routing/failover logic doesn't need to change.
 */

const getConfig = () => {
  const apiKey = process.env.CARTRACK_API_KEY;
  const accountId = process.env.CARTRACK_ACCOUNT_ID;
  if (!apiKey || !accountId) {
    throw new Error(
      'CARTRACK_API_KEY / CARTRACK_ACCOUNT_ID are not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  return { apiKey, accountId };
};

export const cartrackClient: GpsProviderClient = {
  getVehicleLocation: async (gpsDeviceId) => {
    getConfig();
    throw new Error(`Cartrack getVehicleLocation not yet implemented for device ${gpsDeviceId}`);
  },
  triggerImmobilization: async (gpsDeviceId) => {
    getConfig();
    throw new Error(`Cartrack Start Prevent not yet implemented for device ${gpsDeviceId}`);
  },
  subscribeToGeofenceAlerts: async (gpsDeviceId) => {
    getConfig();
    throw new Error(`Cartrack geofence subscription not yet implemented for device ${gpsDeviceId}`);
  },
  checkHealth: async () => {
    const start = Date.now();
    try {
      getConfig();
      // TODO: real health-check ping against Cartrack's API.
      return { healthy: false, checkedAt: new Date(), latencyMs: Date.now() - start };
    } catch {
      return { healthy: false, checkedAt: new Date(), latencyMs: null };
    }
  },
};
