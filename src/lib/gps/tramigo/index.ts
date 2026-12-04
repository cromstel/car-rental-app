import type {
  GpsProviderClient,
  GeofenceAlert,
  ProviderHealth,
  VehicleLocation,
} from '@/lib/gps/types';
import { getLogger } from '@/lib/logger';

/**
 * Tramigo integration — PRD §6.8, IMPLEMENT.md §6. Confirmed vendor;
 * built specifically for car rental/corporate leasing in Ghana (geofencing,
 * remote odometer, overspeeding/harsh-driving alerts). Never called
 * directly outside lib/gps/index.ts.
 *
 * **Provenance of what is implemented here.** Unlike Cartrack, Tramigo
 * publishes no public API documentation — the official "Tramigo Cloud API
 * v1.7" document is available only by contacting Tramigo Ltd. The
 * endpoints and response shapes below are therefore taken from the
 * open-source .NET client `DaithiBradley/TramigoAPI` (MIT, NuGet
 * `Tramigo.Client`), whose own README names it as an implementation of
 * "Tramigo Cloud API v1.7". Three things WERE confirmed live against
 * Tramigo's own servers during implementation:
 *
 *   - `GET /api/config` → 200, returns the canonical `apiUrl`.
 *   - `POST /api/login` → 401 `{"error":"invalid_credentials"}` on bad
 *     credentials, confirming the path, method and body shape.
 *   - `POST https://tramigocloud.com/api/command` → 400 on a bad body,
 *     confirming the command route exists and is open.
 *
 * So the auth flow and the command routes are vendor-confirmed; the
 * remaining read paths are third-party-derived. They are marked as such
 * below, and every response is parsed defensively — a field that is
 * absent or in an unexpected shape produces a clear error rather than a
 * silently wrong position.
 *
 * Auth is a login that returns a bearer token:
 *
 *   POST https://api.tracking.tramigocloud.com/api/login
 *   { "type": "app/login", "username": "…", "password": "…" }
 *   → { access_token, expires_in, refresh_token, token_type }
 *
 * Subsequent calls carry `Authorization: Bearer <access_token>`. The
 * token is cached until shortly before it expires.
 *
 * The device id this module is called with is Tramigo's numeric device
 * id, stored on `Vehicle.gpsDeviceId`.
 */

const log = getLogger();

export type TramigoConfig = {
  username: string;
  password: string;
  baseUrl: string;
  commandBaseUrl: string;
};

const DEFAULT_BASE_URL = 'https://api.tracking.tramigocloud.com';
const DEFAULT_COMMAND_BASE_URL = 'https://tramigocloud.com';

export const getTramigoConfig = (): TramigoConfig => {
  const username = process.env.TRAMIGO_USERNAME ?? process.env.TRAMIGO_ACCOUNT_ID;
  const password = process.env.TRAMIGO_API_KEY;

  if (!username || !password) {
    throw new Error(
      'TRAMIGO_USERNAME (or TRAMIGO_ACCOUNT_ID) and TRAMIGO_API_KEY must be set (.env.example, IMPLEMENT.md §4). Tramigo authenticates by exchanging a username and password for a bearer token.',
    );
  }

  return {
    username,
    password,
    baseUrl: process.env.TRAMIGO_API_URL ?? DEFAULT_BASE_URL,
    commandBaseUrl: process.env.TRAMIGO_COMMAND_BASE_URL ?? DEFAULT_COMMAND_BASE_URL,
  };
};

export class TramigoApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(`[Tramigo] ${message}`);
    this.name = 'TramigoApiError';
    this.status = status;
  }
}

type TramigoToken = {
  access_token: string;
  expires_in?: number;
  token_type?: string;
};

/**
 * Cached bearer token. Tramigo's login is a real credential exchange, and
 * the fleet map polls locations; logging in on every poll would hammer
 * the auth endpoint and risk rate-limiting it.
 */
let cachedToken: { token: string; expiresAt: number } | null = null;

/** Refresh this many seconds before the token actually expires. */
const TOKEN_REFRESH_MARGIN_MS = 60_000;

const login = async (config: TramigoConfig): Promise<string> => {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.token;

  const response = await fetch(`${config.baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'cit-car-rentals/1.0',
    },
    body: JSON.stringify({
      type: 'app/login',
      username: config.username,
      password: config.password,
    }),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as {
        error?: string;
        error_description?: string;
        message?: string;
      };
      detail = body.error_description ?? body.message ?? body.error ?? detail;
    } catch {
      // Keep the status-code detail.
    }
    throw new TramigoApiError(`login failed — ${detail}`, response.status);
  }

  const body = (await response.json()) as TramigoToken;
  if (!body.access_token) {
    throw new TramigoApiError('login response contained no access_token', 502);
  }

  const lifetimeMs = (body.expires_in ?? 3600) * 1000;
  cachedToken = {
    token: body.access_token,
    expiresAt: Date.now() + lifetimeMs - TOKEN_REFRESH_MARGIN_MS,
  };
  return body.access_token;
};

/** Drop the cached token — used when the API rejects it as expired. */
export const clearTramigoToken = (): void => {
  cachedToken = null;
};

const request = async <T>(
  config: TramigoConfig,
  path: string,
  init: { method?: string; body?: unknown; retryOnUnauthorized?: boolean } = {},
): Promise<T> => {
  const token = await login(config);

  const response = await fetch(`${config.baseUrl}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      'User-Agent': 'cit-car-rentals/1.0',
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });

  // A cached token can expire before its advertised lifetime. One retry
  // with a fresh token covers that without looping.
  if (response.status === 401 && init.retryOnUnauthorized !== false) {
    clearTramigoToken();
    return request<T>(config, path, { ...init, retryOnUnauthorized: false });
  }

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as {
        error?: string;
        error_description?: string;
        message?: string;
      };
      detail = body.error_description ?? body.message ?? body.error ?? detail;
    } catch {
      // Keep the status-code detail.
    }
    throw new TramigoApiError(detail, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
};

/**
 * A Tramigo report. Field names are the vendor's own (PascalCase with
 * underscores), as exposed by the .NET client's `JsonPropertyName`
 * attributes.
 */
type TramigoMainReport = {
  Latitude?: string | null;
  Longitude?: string | null;
  Speed?: string | null;
};

type TramigoReport = {
  ID?: number;
  Device_ID?: string;
  DateTime_Actual?: string | null;
  DateTime_Received?: string | null;
  Generated_Utc?: string | null;
  Type?: string | null;
  main_reports?: TramigoMainReport[];
};

/**
 * Parse a Tramigo timestamp. The vendor's strings look like
 * `2023-04-05 14:22:31` (space separator, no timezone marker); the
 * `Generated_Utc` field is the UTC one. A trailing `Z` is added when the
 * value carries no offset, so a naive local timestamp is not silently
 * treated as local time in a UTC container.
 */
export const parseTramigoTimestamp = (
  value: string | null | undefined,
  fallback: Date | null = null,
): Date | null => {
  if (!value) return fallback;
  const trimmed = value.trim();
  const withSeparator = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(trimmed)
    ? trimmed.replace(' ', 'T')
    : trimmed;
  const hasOffset = /(?:Z|[+-]\d{2}:?\d{2})$/.test(withSeparator);
  const parsed = new Date(hasOffset ? withSeparator : `${withSeparator}Z`);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
};

/**
 * Tramigo reports every numeric field as a STRING. `Number('−25.00225')`
 * is NaN, so a value that is not a finite number is treated as absent
 * rather than coerced to zero — a vehicle at the equator is not at
 * 0°0′.
 */
const toNumber = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

export const tramigoClient: GpsProviderClient = {
  getVehicleLocation: async (gpsDeviceId: string): Promise<VehicleLocation> => {
    const config = getTramigoConfig();
    const deviceId = Number(gpsDeviceId);
    if (!Number.isFinite(deviceId)) {
      throw new TramigoApiError(
        `"${gpsDeviceId}" is not a Tramigo device id (the API expects an integer)`,
        400,
      );
    }

    const report = await request<TramigoReport>(
      config,
      `/api/reports/last_location/${encodeURIComponent(gpsDeviceId)}`,
    );

    const main = report.main_reports?.[0];
    const lat = toNumber(main?.Latitude);
    const lng = toNumber(main?.Longitude);

    if (lat === null || lng === null) {
      throw new TramigoApiError(
        `Tramigo device ${gpsDeviceId} has no location in its latest report`,
        404,
      );
    }

    return {
      vehicleId: gpsDeviceId,
      lat,
      lng,
      speedKph: toNumber(main?.Speed),
      timestamp:
        parseTramigoTimestamp(report.DateTime_Actual) ??
        parseTramigoTimestamp(report.DateTime_Received) ??
        parseTramigoTimestamp(report.Generated_Utc) ??
        new Date(),
    };
  },

  triggerImmobilization: async (gpsDeviceId: string): Promise<{ success: boolean }> => {
    const config = getTramigoConfig();
    const deviceId = Number(gpsDeviceId);
    if (!Number.isFinite(deviceId)) {
      throw new TramigoApiError(
        `"${gpsDeviceId}" is not a Tramigo device id (the API expects an integer)`,
        400,
      );
    }

    // Tramigo DOES have remote immobilisation: `POST /api/command/immobilize`
    // with `{ "value": "activate" | "deactivate" }`. (An earlier version of
    // this file claimed the feature was Cartrack-only; that was wrong.)
    //
    // The command host is `tramigocloud.com`, not the read host, and the
    // request body is a single-element `request` array.
    const token = await login(config);
    const response = await fetch(`${config.commandBaseUrl}/api/command/immobilize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'cit-car-rentals/1.0',
      },
      body: JSON.stringify({ request: [{ device_id: deviceId, value: 'activate' }] }),
    });

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const body = (await response.json()) as { message?: string; error?: string };
        detail = body.message ?? body.error ?? detail;
      } catch {
        // Keep the status-code detail.
      }
      throw new TramigoApiError(`immobilise command failed — ${detail}`, response.status);
    }

    const payload = (await response.json()) as { StatusText?: string; MessageId?: number }[];
    const first = Array.isArray(payload) ? payload[0] : undefined;
    // The command API answers with a per-device result. A result that
    // reports a failure status must not be reported as a success.
    const statusText = first?.StatusText ?? '';
    if (statusText && !/^(ok|success|accepted|queued)/i.test(statusText)) {
      throw new TramigoApiError(`immobilise command was rejected: ${statusText}`, response.status);
    }

    return { success: true };
  },

  subscribeToGeofenceAlerts: async (
    gpsDeviceId: string,
    onAlert: (alert: GeofenceAlert) => void,
  ): Promise<() => void> => {
    const config = getTramigoConfig();
    const deviceId = Number(gpsDeviceId);
    if (!Number.isFinite(deviceId)) {
      throw new TramigoApiError(
        `"${gpsDeviceId}" is not a Tramigo device id (the API expects an integer)`,
        400,
      );
    }

    /**
     * Tramigo's zone crossings arrive as REPORT TYPES, not as a zone
     * subscription: `ZoneIn` (68) and `ZoneOut` (69). There is no
     * confirmed public zone-CRUD endpoint, so the zones this app
     * defines in its own `Geofence` table cannot be pushed to Tramigo.
     *
     * What CAN be done — and what this does — is poll the device's
     * reports for zone transitions and raise an alert on a `ZoneOut`.
     * The authoritative geofence evaluation still happens in
     * `lib/gps/ingest.ts`, against CIT's own fences; this subscription
     * exists so a vendor-side zone exit surfaces promptly rather than
     * waiting for the next scheduled ingest.
     */
    const ZONE_OUT_REPORT_TYPE = 69;
    const POLL_INTERVAL_MS = 60_000;
    const seen = new Set<string>();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      if (stopped) return;
      const now = new Date();
      const format = (date: Date) => date.toISOString().slice(0, 19).replace('T', ' ');

      try {
        const payload = await request<{ data?: TramigoReport[] }>(
          config,
          `/api/reports/${encodeURIComponent(gpsDeviceId)}?page=1&per_page=50&start_date=${encodeURIComponent(
            format(new Date(now.getTime() - 24 * 60 * 60 * 1000)),
          )}&end_date=${encodeURIComponent(format(now))}&report_types[]=${ZONE_OUT_REPORT_TYPE}`,
        );

        (payload.data ?? []).forEach((report) => {
          if (Number(report.Type) !== ZONE_OUT_REPORT_TYPE) return;
          const main = report.main_reports?.[0];
          const lat = toNumber(main?.Latitude);
          const lng = toNumber(main?.Longitude);
          if (lat === null || lng === null) return;

          const key = `${report.ID ?? ''}|${report.Device_ID ?? ''}|${report.DateTime_Actual ?? ''}`;
          if (seen.has(key)) return;
          seen.add(key);

          onAlert({
            vehicleId: gpsDeviceId,
            breached: true,
            lat,
            lng,
            timestamp: parseTramigoTimestamp(report.DateTime_Actual, now) ?? now,
          });
        });
      } catch (error) {
        log.warn(
          { provider: 'TRAMIGO', deviceId: gpsDeviceId, error: (error as Error).message },
          'Tramigo geofence alert poll failed',
        );
      }

      if (!stopped) {
        timer = setTimeout(poll, POLL_INTERVAL_MS);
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
      const config = getTramigoConfig();
      // `GET /api/config` is unauthenticated and returns the canonical
      // API URL, so it answers "is Tramigo reachable" without spending a
      // login.
      const response = await fetch(`${config.baseUrl}/api/config`, {
        headers: { Accept: 'application/json', 'User-Agent': 'cit-car-rentals/1.0' },
      });

      const latencyMs = Date.now() - start;
      if (!response.ok) {
        return { healthy: false, checkedAt: new Date(), latencyMs };
      }
      const body = (await response.json()) as { apiUrl?: string };
      return {
        healthy: typeof body.apiUrl === 'string' && body.apiUrl.length > 0,
        checkedAt: new Date(),
        latencyMs,
      };
    } catch {
      return { healthy: false, checkedAt: new Date(), latencyMs: null };
    }
  },
};
