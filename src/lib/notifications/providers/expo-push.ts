import {
  NotificationProviderError,
  type PushProviderName,
  type PushSendRequest,
  type PushSendResult,
} from './types';

/**
 * Expo push service — mobile push notifications for the Expo app in
 * `mobile/` (PRD §6.13 Android app, §6.15 notifications).
 *
 * Confirmed against Expo's own published "Sending notifications"
 * reference rather than assumed:
 *
 *   POST https://exp.host/--/api/v2/push/send
 *   Accept: application/json
 *   Content-Type: application/json
 *   Authorization: Bearer <access token>   ← only when enhanced push
 *                                            security is enabled on the
 *                                            Expo project; without it
 *                                            the service answers
 *                                            `UNAUTHORIZED`
 *
 * The body is either ONE message object or an ARRAY of up to **100**
 * message objects, all for the same Expo project. Sending more than 100
 * in one request is refused with
 * `PUSH_TOO_MANY_MESSAGES` / `You are trying to send more than 100 push
 * notifications in one request.`
 *
 * A message is `{ to, title?, body?, data?, sound?, badge?, channelId?,
 * priority?, ttl?, expiration?, subtitle?, … }`, where `to` is an Expo
 * push token (`ExponentPushToken[…]` or `ExpoPushToken[…]`).
 *
 * Success is HTTP 200 whose `data` is an ARRAY OF PUSH TICKETS, one per
 * message, in request order. Each ticket is either
 * `{ "status": "ok", "id": "<receipt id>" }` or
 * `{ "status": "error", "message": "…", "details": { "error": "…" } }`.
 * The per-ticket error codes include `DeviceNotRegistered`,
 * `MessageTooBig`, `MessageRateExceeded`, `MismatchSenderId` and
 * `InvalidCredentials`.
 *
 * **A 200 is NOT a delivery.** It only means Expo accepted the ticket;
 * the receipt (POST `/push/getReceipts`) tells you whether FCM/APNs
 * actually took it, and receipts only become available about 15 minutes
 * later, so there is nothing useful to poll synchronously here.
 *
 * **The transport was chosen because the app IS Expo.** The Expo push
 * service routes to both Android (FCM) and iOS (APNs) without the
 * server holding Firebase server keys or an APNs certificate — the app
 * only has to hand over an Expo push token. FCM-direct would have meant
 * introducing a Firebase project and its credentials for no benefit the
 * requirements ask for.
 */

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** The Expo push service accepts at most 100 messages per request. */
export const EXPO_PUSH_MAX_BATCH = 100;

export type ExpoPushConfig = {
  /**
   * The Expo access token, sent as a bearer credential. Required when the
   * Expo project has enhanced push security enabled; harmless otherwise
   * (the service accepts it either way).
   */
  accessToken: string | null;
};

export const getExpoPushConfig = (): ExpoPushConfig => {
  const accessToken = process.env.PUSH_NOTIFICATION_KEY ?? null;
  return { accessToken: accessToken && accessToken.trim() ? accessToken.trim() : null };
};

/**
 * One Expo push ticket.
 *
 * `status` is `ok` or `error`. `details.error` carries the machine-
 * readable reason — `DeviceNotRegistered` is the important one, and it
 * means the token is dead and must be dropped.
 */
export type ExpoPushTicket = {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
};

type ExpoPushResponse = {
  data?: ExpoPushTicket[] | ExpoPushTicket;
  errors?: { code?: string; message?: string }[];
};

export const sendViaExpoPush = async (
  config: ExpoPushConfig,
  request: PushSendRequest,
): Promise<PushSendResult> => {
  const { messages } = request;
  if (messages.length === 0) {
    return { sent: 0, failed: 0, ids: [], errors: [] };
  }
  if (messages.length > EXPO_PUSH_MAX_BATCH) {
    throw new NotificationProviderError(
      'expo-push',
      `A single request may carry at most ${EXPO_PUSH_MAX_BATCH} messages (got ${messages.length})`,
    );
  }

  // One message object per destination, sent as an array — the documented
  // bulk shape. Tickets come back 1:1 in request order, so each ticket maps
  // back to exactly the message (and therefore the token) that produced it.
  const response = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'User-Agent': 'cit-car-rentals/1.0',
      ...(config.accessToken ? { Authorization: `Bearer ${config.accessToken}` } : {}),
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const payload = (await response.json()) as ExpoPushResponse;
      const first = payload.errors?.[0];
      if (first) detail = `${first.code ?? 'Error'}: ${first.message ?? 'push request failed'}`;
    } catch {
      // A non-JSON error body (a proxy error page, a gateway timeout) is
      // still an error — the status code alone is the detail we have.
    }
    throw new NotificationProviderError('expo-push', detail, response.status);
  }

  const payload = (await response.json()) as ExpoPushResponse;

  // The documented shape is an ARRAY of tickets, one per message. A
  // single-message request still comes back as an array; the object
  // branch is a defensive fallback for a proxy that rewrote it.
  const rawTickets: ExpoPushTicket[] = [];
  if (Array.isArray(payload.data)) {
    rawTickets.push(...payload.data);
  } else if (payload.data) {
    rawTickets.push(payload.data);
  }

  const ids: string[] = [];
  const errors: { token: string; code: string | null; message: string }[] = [];

  rawTickets.forEach((ticket, index) => {
    const token = messages[index]?.to ?? 'unknown';
    if (ticket.status === 'ok') {
      if (ticket.id) ids.push(ticket.id);
      return;
    }
    errors.push({
      token,
      code: ticket.details?.error ?? null,
      message: ticket.message ?? 'push ticket rejected',
    });
  });

  // A ticket count below the message count means the service answered
  // with fewer tickets than messages — one of them was never accepted.
  // Treating that as success would report a delivery that cannot have
  // happened.
  const missing = messages.length - rawTickets.length;
  if (missing > 0) {
    errors.push({
      token: 'unknown',
      code: 'MISSING_TICKET',
      message: `Expo returned ${rawTickets.length} tickets for ${messages.length} messages`,
    });
  }

  return {
    sent: ids.length,
    failed: errors.length,
    ids,
    errors,
  };
};

export const EXPO_PUSH_PROVIDER_NAME: PushProviderName = 'expo-push';
