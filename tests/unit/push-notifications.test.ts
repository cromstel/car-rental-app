import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import {
  EXPO_PUSH_MAX_BATCH,
  getExpoPushConfig,
  sendViaExpoPush,
} from '@/lib/notifications/providers/expo-push';
import { NotificationProviderError } from '@/lib/notifications/providers/types';
import { renderPush } from '@/lib/notifications/push-templates';

/**
 * The Expo push transport.
 *
 * Three things are worth pinning down here, because each of them is a
 * way to report a push that never happened as one that did:
 *
 *  - the request shape (endpoint, auth header, body) — a push service
 *    that answers 200 to a malformed body is still a push that never
 *    arrived;
 *  - the RESPONSE shape — Expo answers HTTP 200 with a `data` ARRAY of
 *    tickets, one per message, and each ticket can be an error. A 200
 *    is not a delivery;
 *  - the partial-failure case — one push to three devices where one is
 *    rejected must not report total success.
 */

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const okTicket = (id: string) => ({ status: 'ok' as const, id });
const errorTicket = (message: string, error: string) => ({
  status: 'error' as const,
  message,
  details: { error },
});

const message = (to: string) => ({
  to,
  title: 'Booking confirmed',
  body: 'Your Toyota Corolla is booked from 2026-09-10.',
  data: { screen: 'booking', bookingId: 'bk_123' },
});

/** Build a minimal Response-alike for the mocked fetch. */
const jsonResponse = (body: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

let fetchMock: ReturnType<typeof vi.fn>;

const lastRequest = () => {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return {
    url,
    init,
    headers: (init.headers ?? {}) as Record<string, string>,
    body: JSON.parse(String(init.body)) as unknown,
  };
};

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  delete process.env.PUSH_NOTIFICATION_KEY;
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Expo push provider — request shape', () => {
  it('posts to the documented send endpoint', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [okTicket('tkt_1')] }));

    await sendViaExpoPush(getExpoPushConfig(), { messages: [message('ExponentPushToken[abc]')] });

    const { url, init } = lastRequest();
    expect(url).toBe(EXPO_PUSH_URL);
    expect(init.method).toBe('POST');
  });

  it('sends the message as one object per device, with title, body and data', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [okTicket('tkt_1')] }));

    await sendViaExpoPush(getExpoPushConfig(), { messages: [message('ExponentPushToken[abc]')] });

    const { body } = lastRequest();
    expect(body).toEqual([
      {
        to: 'ExponentPushToken[abc]',
        title: 'Booking confirmed',
        body: 'Your Toyota Corolla is booked from 2026-09-10.',
        data: { screen: 'booking', bookingId: 'bk_123' },
      },
    ]);
  });

  it('sends the access token as a bearer credential when one is configured', async () => {
    process.env.PUSH_NOTIFICATION_KEY = 'expo-access-token';
    fetchMock.mockResolvedValue(jsonResponse({ data: [okTicket('tkt_1')] }));

    await sendViaExpoPush(getExpoPushConfig(), { messages: [message('ExponentPushToken[abc]')] });

    const { headers } = lastRequest();
    expect(headers.Authorization).toBe('Bearer expo-access-token');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('omits the Authorization header when no access token is configured', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [okTicket('tkt_1')] }));

    await sendViaExpoPush(getExpoPushConfig(), { messages: [message('ExponentPushToken[abc]')] });

    const { headers } = lastRequest();
    expect(headers.Authorization).toBeUndefined();
  });

  it('reads the access token from PUSH_NOTIFICATION_KEY', () => {
    expect(getExpoPushConfig().accessToken).toBeNull();

    process.env.PUSH_NOTIFICATION_KEY = '  token-with-spaces  ';
    // Trimmed — a trailing newline in a .env value must not corrupt the header.
    expect(getExpoPushConfig().accessToken).toBe('token-with-spaces');

    process.env.PUSH_NOTIFICATION_KEY = '   ';
    expect(getExpoPushConfig().accessToken).toBeNull();
  });

  it('refuses a batch larger than the service accepts', async () => {
    const messages = Array.from({ length: EXPO_PUSH_MAX_BATCH + 1 }, (_, i) =>
      message(`ExponentPushToken[t${i}]`),
    );

    await expect(sendViaExpoPush(getExpoPushConfig(), { messages })).rejects.toBeInstanceOf(
      NotificationProviderError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Expo push provider — response handling', () => {
  it('reports every accepted message', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [okTicket('tkt_1'), okTicket('tkt_2')] }));

    const result = await sendViaExpoPush(getExpoPushConfig(), {
      messages: [message('ExponentPushToken[a]'), message('ExponentPushToken[b]')],
    });

    expect(result.sent).toBe(2);
    expect(result.failed).toBe(0);
    expect(result.ids).toEqual(['tkt_1', 'tkt_2']);
    expect(result.errors).toEqual([]);
  });

  it('does NOT report total success when one of three devices fails', async () => {
    // The bug this guards: a 200 response body carrying a per-ticket
    // error is still a 200, and treating the HTTP status as the verdict
    // reports a push to a dead device as delivered.
    fetchMock.mockResolvedValue(
      jsonResponse({
        data: [
          okTicket('tkt_1'),
          errorTicket('The recipient device is not registered', 'DeviceNotRegistered'),
          okTicket('tkt_3'),
        ],
      }),
    );

    const result = await sendViaExpoPush(getExpoPushConfig(), {
      messages: [
        message('ExponentPushToken[a]'),
        message('ExponentPushToken[b]'),
        message('ExponentPushToken[c]'),
      ],
    });

    expect(result.sent).toBe(2);
    expect(result.failed).toBe(1);
    expect(result.ids).toEqual(['tkt_1', 'tkt_3']);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].code).toBe('DeviceNotRegistered');
    // The failing ticket names the device that failed, so the caller can
    // drop exactly that token rather than the whole batch.
    expect(result.errors[0].token).toBe('ExponentPushToken[b]');
  });

  it('reports a failure when Expo returns fewer tickets than messages', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: [okTicket('tkt_1')] }));

    const result = await sendViaExpoPush(getExpoPushConfig(), {
      messages: [message('ExponentPushToken[a]'), message('ExponentPushToken[b]')],
    });

    expect(result.sent).toBe(1);
    expect(result.failed).toBe(1);
    expect(result.errors[0].code).toBe('MISSING_TICKET');
  });

  it('raises on a non-2xx response and keeps the status code', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ errors: [{ code: 'PUSH_TOO_MANY_MESSAGES', message: 'too many' }] }, 400),
    );

    await expect(
      sendViaExpoPush(getExpoPushConfig(), { messages: [message('ExponentPushToken[a]')] }),
    ).rejects.toThrow(/PUSH_TOO_MANY_MESSAGES/);
  });

  it('raises on a 401 with no JSON body', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => {
        throw new Error('not json');
      },
    });

    await expect(
      sendViaExpoPush(getExpoPushConfig(), { messages: [message('ExponentPushToken[a]')] }),
    ).rejects.toBeInstanceOf(NotificationProviderError);
  });
});

describe('push templates', () => {
  it('carries a booking deep-link so a tap lands on the right screen', () => {
    const rendered = renderPush({
      template: 'booking-confirmed',
      data: {
        bookingId: 'bk_1',
        vehicleName: 'Toyota Corolla (GR-1234-26)',
        startDate: '2026-09-10',
      },
    });

    expect(rendered.data.screen).toBe('booking');
    expect(rendered.data.bookingId).toBe('bk_1');
  });

  it('states the amount refunded on a cancellation', () => {
    const rendered = renderPush({
      template: 'booking-cancelled',
      data: { bookingId: 'bk_1', refundAmountGhs: 150 },
    });

    expect(rendered.body).toContain('150');
  });

  it('does not promise a refund when there is none', () => {
    const rendered = renderPush({
      template: 'booking-cancelled',
      data: { bookingId: 'bk_1' },
    });

    expect(rendered.body).not.toContain('refunded');
  });

  it('sends the loyalty tier-up to the loyalty screen, not a booking', () => {
    const rendered = renderPush({ template: 'loyalty-tier-up', data: { newTier: 'SILVER' } });

    expect(rendered.data.screen).toBe('loyalty');
    expect(rendered.data.bookingId).toBeUndefined();
    expect(rendered.body).toContain('SILVER');
  });
});
