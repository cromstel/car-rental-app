import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PUSH_ANDROID_CHANNEL_ID, sendPushToCustomer } from '@/lib/notifications/push';

/**
 * The push send path: looking up a customer's devices, and what happens
 * when Expo says a token is dead.
 *
 * `DeviceNotRegistered` is the important case. Expo is telling us the
 * token will never work again — the app was uninstalled, or the handset
 * was reset. Keeping the row means every future push pays for a request
 * that cannot succeed, forever, and the customer keeps a device that
 * silently receives nothing. So the token is dropped.
 *
 * The drop is keyed by the TOKEN, and the tokens came from this
 * customer's own device list, so no other customer's device can be
 * removed by it.
 */

const { pushDeviceFindMany, pushDeviceDeleteMany, sendViaExpoPush } = vi.hoisted(() => ({
  pushDeviceFindMany: vi.fn(),
  pushDeviceDeleteMany: vi.fn(),
  sendViaExpoPush: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    pushDevice: {
      findMany: pushDeviceFindMany,
      deleteMany: pushDeviceDeleteMany,
    },
  },
}));

vi.mock('@/lib/notifications/providers/expo-push', () => ({
  getExpoPushConfig: () => ({ accessToken: null }),
  sendViaExpoPush: (...args: unknown[]) => sendViaExpoPush(...args),
}));

const DEVICE_A = { id: 'dev_a', token: 'ExponentPushToken[aaaa]', platform: 'ANDROID' };
const DEVICE_B = { id: 'dev_b', token: 'ExponentPushToken[bbbb]', platform: 'IOS' };

beforeEach(() => {
  vi.clearAllMocks();
  pushDeviceFindMany.mockResolvedValue([DEVICE_A, DEVICE_B]);
  pushDeviceDeleteMany.mockResolvedValue({ count: 1 });
  sendViaExpoPush.mockResolvedValue({ sent: 2, failed: 0, ids: ['t1', 't2'], errors: [] });
});

describe('sendPushToCustomer', () => {
  it('sends one message per registered device', async () => {
    await sendPushToCustomer({
      customerId: 'cust_1',
      template: 'booking-confirmed',
      data: { bookingId: 'bk_1', vehicleName: 'Toyota Corolla', startDate: '2026-09-10' },
    });

    expect(pushDeviceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { customerId: 'cust_1' } }),
    );
    expect(sendViaExpoPush).toHaveBeenCalledTimes(1);
    const [, { messages }] = sendViaExpoPush.mock.calls[0] as [
      unknown,
      { messages: { to: string; channelId?: string | null; title: string }[] },
    ];
    expect(messages).toHaveLength(2);
    expect(messages.map((m) => m.to)).toEqual([DEVICE_A.token, DEVICE_B.token]);
  });

  it('gives Android devices the channel the app registers', async () => {
    await sendPushToCustomer({
      customerId: 'cust_1',
      template: 'booking-confirmed',
      data: { bookingId: 'bk_1', vehicleName: 'Toyota Corolla', startDate: '2026-09-10' },
    });

    const [, { messages }] = sendViaExpoPush.mock.calls[0] as [
      unknown,
      { messages: { to: string; channelId?: string | null }[] },
    ];
    expect(messages[0].channelId).toBe(PUSH_ANDROID_CHANNEL_ID);
    // iOS has no channels — sending one is meaningless.
    expect(messages[1].channelId).toBeNull();
  });

  it('sends nothing, and does not call the provider, when the customer has no devices', async () => {
    pushDeviceFindMany.mockResolvedValue([]);

    const result = await sendPushToCustomer({
      customerId: 'cust_1',
      template: 'booking-confirmed',
      data: { bookingId: 'bk_1', vehicleName: 'Toyota Corolla', startDate: '2026-09-10' },
    });

    expect(sendViaExpoPush).not.toHaveBeenCalled();
    expect(result).toEqual({ sent: 0, failed: 0, ids: [], errors: [] });
  });

  it('drops a token Expo reports as DeviceNotRegistered', async () => {
    sendViaExpoPush.mockResolvedValue({
      sent: 1,
      failed: 1,
      ids: ['t1'],
      errors: [
        {
          token: DEVICE_B.token,
          code: 'DeviceNotRegistered',
          message: 'The recipient device is not registered',
        },
      ],
    });

    await sendPushToCustomer({
      customerId: 'cust_1',
      template: 'booking-confirmed',
      data: { bookingId: 'bk_1', vehicleName: 'Toyota Corolla', startDate: '2026-09-10' },
    });

    expect(pushDeviceDeleteMany).toHaveBeenCalledWith({
      where: { token: { in: [DEVICE_B.token] } },
    });
  });

  it('keeps a device when the failure is something else', async () => {
    // A rate-limit or a transient service error must not cost the
    // customer their notifications permanently.
    sendViaExpoPush.mockResolvedValue({
      sent: 1,
      failed: 1,
      ids: ['t1'],
      errors: [{ token: DEVICE_B.token, code: 'MessageRateExceeded', message: 'too many' }],
    });

    await sendPushToCustomer({
      customerId: 'cust_1',
      template: 'booking-confirmed',
      data: { bookingId: 'bk_1', vehicleName: 'Toyota Corolla', startDate: '2026-09-10' },
    });

    expect(pushDeviceDeleteMany).not.toHaveBeenCalled();
  });
});
