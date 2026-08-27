import type { GpsProviderClient } from '@/lib/gps/types';

/**
 * Tramigo integration — PRD §6.8, IMPLEMENT.md §6. Confirmed vendor;
 * built specifically for car rental/corporate leasing in Ghana (geofencing,
 * remote odometer, overspeeding/harsh-driving alerts). Never called
 * directly outside lib/gps/index.ts.
 *
 * NOT YET WIRED TO TRAMIGO'S REAL API — same environment constraint as
 * lib/gps/cartrack (see that file's header and PROGRESS.md).
 */

const getConfig = () => {
  const apiKey = process.env.TRAMIGO_API_KEY;
  const accountId = process.env.TRAMIGO_ACCOUNT_ID;
  if (!apiKey || !accountId) {
    throw new Error(
      'TRAMIGO_API_KEY / TRAMIGO_ACCOUNT_ID are not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  return { apiKey, accountId };
};

export const tramigoClient: GpsProviderClient = {
  getVehicleLocation: async (gpsDeviceId) => {
    getConfig();
    throw new Error(`Tramigo getVehicleLocation not yet implemented for device ${gpsDeviceId}`);
  },
  triggerImmobilization: async (gpsDeviceId) => {
    getConfig();
    throw new Error(
      `Tramigo has no immobilization feature (Cartrack-only, PRD §6.8) — device ${gpsDeviceId}`,
    );
  },
  subscribeToGeofenceAlerts: async (gpsDeviceId) => {
    getConfig();
    throw new Error(`Tramigo geofence subscription not yet implemented for device ${gpsDeviceId}`);
  },
  checkHealth: async () => {
    const start = Date.now();
    try {
      getConfig();
      // TODO: real health-check ping against Tramigo's API.
      return { healthy: false, checkedAt: new Date(), latencyMs: Date.now() - start };
    } catch {
      return { healthy: false, checkedAt: new Date(), latencyMs: null };
    }
  },
};
