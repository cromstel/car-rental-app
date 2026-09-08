import { customerAuthClient } from '@/lib/auth/client';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL;

/**
 * Calls this app's own REST routes (bookings, payments, SOS, etc.) — NOT
 * Better Auth's own /api/auth/customer/* endpoints, which the Expo client
 * plugin already handles token attachment for automatically.
 *
 * Better Auth's Expo integration stores the session as a bearer token via
 * expo-secure-store (no cookie jar in React Native); the rest of this
 * app's routes still read the session via Better Auth's own cookie-based
 * getSession() server-side, so the documented bridge is to read the
 * client's cookie representation and forward it manually. `credentials:
 * 'omit'` is required alongside this — letting fetch's own credential
 * handling run too would conflict with the header set here.
 *
 * **This bridge is native-only, by design.** `Cookie` is a forbidden header
 * name on the web platform: a browser silently drops it, and
 * `credentials: 'omit'` suppresses the real one, so every authenticated
 * call from `expo start --web` gets a 401. Making the web target work would
 * need cross-origin CORS-with-credentials plumbing on the Next.js side that
 * PRD §6.13 ("Android App") does not ask for. The web bundle must still
 * BUILD — that is the three-target bundle check the project verifies on
 * every mobile change, and `*.web.tsx` platform fallbacks exist for the
 * screens that can't — but authenticated use of the web target is out of
 * scope and not a bug to chase.
 */
export const apiFetch = async (path: string, init: RequestInit = {}): Promise<Response> => {
  const cookies = await customerAuthClient.getCookie();
  return fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: 'omit',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookies,
      ...(init.headers ?? {}),
    },
  });
};

/** Thrown by `apiJson`, carrying the HTTP status so callers can branch on it. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type BookingIssue = { code: string; message: string };

/**
 * Thrown when the server refuses a booking for eligibility or corporate
 * credit reasons — ported from the web app's src/hooks/useAvailability.ts so
 * both platforms surface refusals identically.
 *
 * These 403s carry a list of specific, actionable codes (NOT_VERIFIED,
 * EMAIL_NOT_VERIFIED, PHONE_NOT_VERIFIED, LICENSE_EXPIRED, …) in a sibling
 * `issues` array rather than in `error`. Collapsing that to one string is
 * what turns "your driving licence expires before the return date" into
 * "Request failed (403)".
 */
export class BookingRefusedError extends ApiError {
  readonly issues: BookingIssue[];

  constructor(message: string, issues: BookingIssue[], status: number) {
    super(message, status);
    this.name = 'BookingRefusedError';
    this.issues = issues;
  }
}

/**
 * Pull a human-readable message out of whatever the route put in `error`.
 *
 * Routes are not consistent here and can't easily be made so: handlers that
 * hand-write a refusal use a plain string, while any `safeParse` failure
 * returns Zod's flattened object (`{ formErrors, fieldErrors }`). Only
 * handling the string case is why validation failures used to read as a
 * bare "Request failed (400)".
 */
const messageFromErrorBody = (error: unknown, status: number): string => {
  if (typeof error === 'string' && error.length > 0) return error;

  if (error && typeof error === 'object') {
    const flattened = error as {
      formErrors?: unknown;
      fieldErrors?: Record<string, unknown>;
    };

    const formErrors = Array.isArray(flattened.formErrors)
      ? flattened.formErrors.filter((m): m is string => typeof m === 'string')
      : [];
    if (formErrors.length > 0) return formErrors.join(' ');

    // Field errors read better prefixed with the field they belong to —
    // "endDate: Return date must be after the pickup date" beats a bare
    // sentence with no indication of which input to fix.
    const fieldErrors = flattened.fieldErrors ?? {};
    for (const [field, messages] of Object.entries(fieldErrors)) {
      if (Array.isArray(messages)) {
        const first = messages.find((m): m is string => typeof m === 'string');
        if (first) return `${field}: ${first}`;
      }
    }
  }

  return `Request failed (${status})`;
};

/**
 * Read a JSON body defensively.
 *
 * Not every non-OK response is JSON, and the HTML cases are the ones that
 * produce the most confusing failures:
 *  - Several routes call `paginationQuerySchema.parse` rather than
 *    `safeParse`, so `?pageSize=101` throws out of the handler and Next
 *    renders an HTML error page.
 *  - Any route still using `requireCustomerSession()` answers a signed-out
 *    caller with a 307 to `/login`; React Native's fetch FOLLOWS it, so the
 *    response arrives as status 200 with a `<!DOCTYPE` body.
 * Calling `.json()` on either throws a raw SyntaxError from deep inside the
 * fetch layer, which tells a screen nothing.
 */
const readJson = async (response: Response): Promise<unknown> => {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) return null;
  return response.json().catch(() => null);
};

/**
 * `apiFetch` + JSON + error unwrapping, in one place.
 *
 * Surfaces the SERVER'S OWN message rather than a generic failure string:
 * these routes refuse with specific, useful reasons ("Live tracking is only
 * available while a rental is active", an eligibility refusal, a 409 on a
 * double-booked vehicle), and flattening those into "Request failed" throws
 * away the only part the customer can act on.
 */
export const apiJson = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
  const response = await apiFetch(path, init);

  if (!response.ok) {
    const body = (await readJson(response)) as {
      error?: unknown;
      issues?: BookingIssue[];
    } | null;

    const message = messageFromErrorBody(body?.error, response.status);

    // Eligibility/credit refusals carry their detail in `issues`, not `error`.
    if (Array.isArray(body?.issues) && body.issues.length > 0) {
      throw new BookingRefusedError(message, body.issues, response.status);
    }

    throw new ApiError(message, response.status);
  }

  const body = await readJson(response);
  if (body === null) {
    // A 2xx that isn't JSON means we were handed a page, not data — most
    // likely a followed redirect to a sign-in page (see readJson above).
    throw new ApiError('Your session has expired. Please sign in again.', 401);
  }

  return body as T;
};
