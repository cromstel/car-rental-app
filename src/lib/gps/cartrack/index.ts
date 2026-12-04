import type {
  GpsProviderClient,
  GeofenceAlert,
  ProviderHealth,
  VehicleLocation,
} from '@/lib/gps/types';
import { getLogger } from '@/lib/logger';

/**
 * Cartrack integration — PRD §6.8, IMPLEMENT.md §6. Confirmed vendor;
 * Rental & Leasing fleet product (Start Prevent immobilization, live GPS,
 * remote odometer, cross-branch return support, geofencing, predictive
 * maintenance). Never called directly outside lib/gps/index.ts.
 *
 * **Implemented against Cartrack's own published OpenAPI specification**
 * (`https://developer.cartrack.com/openapi/openapi.yaml`, API version
 * 1.26.1126.1) — the endpoints, request bodies, response fields and
 * status codes below are that document's, not guesses.
 *
 * What the spec settled:
 *
 *  - **Auth is HTTP Basic**: the account username as the basic-auth user
 *    and the account's API key as the password. The API key is generated
 *    in Fleetweb under Settings → API Settings. There is no OAuth2 on
 *    this API, and no separate "account id" concept.
 *  - **The fleet is regional.** Each region has its own host
 *    (`fleetapi-za.cartrack.com`, `fleetapi-ng.cartrack.com`, …) and a
 *    credential from one region is rejected by another. `CARTRACK_API_URL`
 *    selects the region; `CARTRACK_REGION` names it for the record.
 *  - **Location** comes from `GET /vehicles/status`, whose
 *    `data[].location` object carries `latitude`, `longitude` and
 *    `updated`. Rate limit: 60 calls/minute.
 *  - **Immobilisation** is `PUT /vehicles/{registration}/start-inhibit`
 *    with `{ "start_inhibit": true }`. It requires a specific Cartrack
 *    fitment and an active contract; a vehicle without the fitment gets
 *    422, an unknown registration 404. The response means "accepted and
 *    queued for the terminal", not "confirmed" — terminal confirmation
 *    can lag by up to an hour.
 *  - **Geofence notifications** are polled, not pushed:
 *    `GET /alerts/notifications` over a ≤31-day window. Each row carries
 *    `latitude`, `longitude`, `event_ts` and `geofence_id`.
 *
 * The device id this module is called with is Cartrack's `vehicle_id`
 * (an integer in the spec), stored on `Vehicle.gpsDeviceId`.
 */

const log = getLogger();

export type CartrackConfig = {
  /** The account username — the basic-auth user. */
  username: string;
  /** The account's API key — the basic-auth password. */
  apiKey: string;
  /** The regional API base URL, including the `/rest` suffix. */
  baseUrl: string;
};

const DEFAULT_BASE_URL = 'https://fleetapi-za.cartrack.com/rest';

export const getCartrackConfig = (): CartrackConfig => {
  const username = process.env.CARTRACK_USERNAME ?? process.env.CARTRACK_ACCOUNT_ID;
  const apiKey = process.env.CARTRACK_API_KEY;
  const baseUrl = process.env.CARTRACK_API_URL ?? DEFAULT_BASE_URL;

  if (!username || !apiKey) {
    throw new Error(
      'CARTRACK_USERNAME (or CARTRACK_ACCOUNT_ID) and CARTRACK_API_KEY must be set (.env.example, IMPLEMENT.md §4). Cartrack authenticates with HTTP Basic: username + API key.',
    );
  }

  return { username, apiKey, baseUrl };
};

/**
 * A basic-auth header for Cartrack. Built here rather than passed to
 * `fetch` as a tuple so the credential never has to be handled twice.
 */
const authHeader = (config: CartrackConfig): string =>
  `Basic ${Buffer.from(`${config.username}:${config.apiKey}`).toString('base64')}`;

export class CartrackApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(`[Cartrack] ${message}`);
    this.name = 'CartrackApiError';
    this.status = status;
  }
}

const request = async <T>(
  config: CartrackConfig,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> => {
  const response = await fetch(`${config.baseUrl}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: authHeader(config),
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      'User-Agent': 'cit-car-rentals/1.0',
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { error?: { message?: string; reason?: string } };
      if (body.error?.message) detail = body.error.message;
    } catch {
      // Keep the status-code detail — a gateway error page is not JSON.
    }
    throw new CartrackApiError(detail, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
};

/**
 * `GET /vehicles/status` row. Only the fields this app uses are typed;
 * the spec carries many more (fuel, tcu battery, driver, …) that are
 * irrelevant to tracking a rental's position.
 */
type CartrackVehicleStatus = {
  data?: {
    vehicle_id?: number;
    registration?: string;
    event_ts?: string;
    speed?: number | null;
    location?: {
      updated?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      gps_fix_type?: number | null;
      position_description?: string | null;
      geofence_ids?: string[];
    } | null;
  }[];
};

/**
 * Parse Cartrack's `event_ts` / `location.updated` timestamps.
 *
 * The spec's examples are `2022-01-28 16:48:03+02` — a space between
 * the date and the time, not a `T`. `new Date('2022-01-28 16:48:03+02')`
 * is parsed inconsistently across engines, so the shape is normalised to
 * an ISO string first. An offset like `+02` (hours only) is also not
 * valid ISO 8601, which requires `+02:00`.
 */
export const parseCartrackTimestamp = (value: string | null | undefined): Date | null => {
  if (!value) return null;

  const trimmed = value.trim();
  const withSeparator = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)
    ? trimmed.replace(' ', 'T')
    : trimmed;
  // `+02` → `+02:00`. A `Z` or an offset that already has minutes is
  // left alone.
  const withColon = withSeparator.replace(/([+-]\d{2})$/, '$1:00');

  const parsed = new Date(withColon);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * Cartrack's speed is km/h already — the spec says so explicitly — so
 * the only work here is rejecting the `null` the spec permits.
 */
const toSpeedKph = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export const cartrackClient: GpsProviderClient = {
  getVehicleLocation: async (gpsDeviceId: string): Promise<VehicleLocation> => {
    const config = getCartrackConfig();
    const vehicleId = Number(gpsDeviceId);
    if (!Number.isFinite(vehicleId)) {
      throw new CartrackApiError(
        `"${gpsDeviceId}" is not a Cartrack vehicle id (the API expects an integer)`,
        400,
      );
    }

    const payload = await request<CartrackVehicleStatus>(
      config,
      // The spec's filter parameter is `filter[vehicle_id]`.
      `/vehicles/status?filter[vehicle_id]=${encodeURIComponent(gpsDeviceId)}`,
    );
    const row =
      payload.data?.find((entry) => entry.vehicle_id === vehicleId) ??
      // A partial-match on the filter is possible, but `vehicle_id` is
      // exact — so a miss here is a real miss, not a pagination artefact.
      undefined;

    if (!row) {
      throw new CartrackApiError(`No Cartrack vehicle with id ${gpsDeviceId}`, 404);
    }

    const { location } = row;
    const lat = location?.latitude;
    const lng = location?.longitude;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      throw new CartrackApiError(
        `Cartrack vehicle ${gpsDeviceId} has no location in its latest status (fix type ${location?.gps_fix_type ?? 'unknown'})`,
        404,
      );
    }

    return {
      vehicleId: gpsDeviceId,
      lat,
      lng,
      speedKph: toSpeedKph(row.speed),
      timestamp:
        parseCartrackTimestamp(location?.updated) ??
        parseCartrackTimestamp(row.event_ts) ??
        new Date(),
    };
  },

  triggerImmobilization: async (gpsDeviceId: string): Promise<{ success: boolean }> => {
    const config = getCartrackConfig();

    // Start Prevent is keyed on the vehicle's REGISTRATION, not its id,
    // so the id has to be resolved first.
    const vehicles = await request<{
      data?: { vehicle_id?: number; registration?: string }[];
    }>(config, `/vehicles?filter[vehicle_id]=${encodeURIComponent(gpsDeviceId)}&limit=1`);

    const registration = vehicles.data?.[0]?.registration;
    if (!registration) {
      throw new CartrackApiError(`No Cartrack vehicle with id ${gpsDeviceId}`, 404);
    }

    await request(config, `/vehicles/${encodeURIComponent(registration)}/start-inhibit`, {
      method: 'PUT',
      body: { start_inhibit: true },
    });

    // The 200 means "accepted and queued for the terminal", NOT "the
    // engine is blocked". The spec is explicit that terminal confirmation
    // can lag the write by up to an hour, so the caller is told the
    // command was accepted — the caller (lib/gps/index.ts) already
    // refuses to run this when the provider is unhealthy, and staff are
    // told to escalate to the vendor and the Police Service.
    return { success: true };
  },

  subscribeToGeofenceAlerts: async (
    gpsDeviceId: string,
    onAlert: (alert: GeofenceAlert) => void,
  ): Promise<() => void> => {
    const config = getCartrackConfig();
    const vehicleId = Number(gpsDeviceId);
    if (!Number.isFinite(vehicleId)) {
      throw new CartrackApiError(
        `"${gpsDeviceId}" is not a Cartrack vehicle id (the API expects an integer)`,
        400,
      );
    }

    /**
     * Cartrack's geofence alerts are POLLED, not pushed — the spec has
     * no geofence webhook, only `GET /alerts/notifications` over a ≤31-day
     * window. So "subscribe" is implemented as a poll loop that turns
     * each notification row into an alert callback.
     *
     * The window is the last 24 hours on every tick, and each row is
     * de-duplicated on `notification_id` + `vehicle_id` + `event_ts` —
     * the spec states that three fields together identify a single
     * notification, and that rows sharing all three are repeats.
     */
    const seen = new Set<string>();
    const POLL_INTERVAL_MS = 60_000;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (stopped) return;
      const now = new Date();
      const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const format = (date: Date) => date.toISOString().slice(0, 19).replace('T', ' ');

      try {
        const payload = await request<{
          data?: {
            notification_id?: string;
            vehicle_id?: number;
            event_ts?: string;
            latitude?: number | null;
            longitude?: number | null;
            geofence_id?: string | null;
          }[];
        }>(
          config,
          `/alerts/notifications?filter[date_from]=${encodeURIComponent(
            format(from),
          )}&filter[date_to]=${encodeURIComponent(format(now))}&filter[vehicle_id]=${encodeURIComponent(
            gpsDeviceId,
          )}&limit=100`,
        );

        (payload.data ?? []).forEach((row) => {
          if (row.vehicle_id !== vehicleId) return;
          if (typeof row.latitude !== 'number' || typeof row.longitude !== 'number') return;

          const key = `${row.notification_id ?? ''}|${row.vehicle_id}|${row.event_ts ?? ''}`;
          if (seen.has(key)) return;
          seen.add(key);

          onAlert({
            vehicleId: gpsDeviceId,
            breached: true,
            lat: row.latitude,
            lng: row.longitude,
            timestamp: parseCartrackTimestamp(row.event_ts) ?? now,
          });
        });
      } catch (error) {
        log.warn(
          { provider: 'CARTRACK', deviceId: gpsDeviceId, error: (error as Error).message },
          'Cartrack geofence alert poll failed',
        );
      }

      if (!stopped) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
        // Do not hold the process open for a background poll.
        if (typeof timer.unref === 'function') timer.unref();
      }
    };

    await poll();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  },

  checkHealth: async (): Promise<ProviderHealth> => {
    const start = Date.now();
    try {
      const config = getCartrackConfig();
      // `GET /health` needs no authentication — it is a liveness probe for
      // the regional instance, not for the account. It is rate-limited to
      // roughly one request every ten seconds, so it is the right probe
      // for "is this region reachable" and the wrong probe for "is my
      // credential valid"; a 401 from it means the region is up but the
      // account is not.
      const response = await fetch(`${config.baseUrl}/health`, {
        headers: { Accept: 'application/json', 'User-Agent': 'cit-car-rentals/1.0' },
      });

      const latencyMs = Date.now() - start;
      if (!response.ok) {
        return { healthy: false, checkedAt: new Date(), latencyMs };
      }
      const body = (await response.json()) as { status?: string };
      return {
        healthy: body.status === 'ok',
        checkedAt: new Date(),
        latencyMs,
      };
    } catch {
      return { healthy: false, checkedAt: new Date(), latencyMs: null };
    }
  },
};
