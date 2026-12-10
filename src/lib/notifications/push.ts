/**
 * Push notifications — PRD §6.13 (Android app), §6.15.
 *
 * **Push is an ADDITIONAL channel, never a replacement.** Email is
 * always sent (it is the durable record — the customer can read it
 * tomorrow); SMS is sent when there is a phone number and a template;
 * push is sent when the customer has a registered device AND the event
 * is one worth interrupting them for. Nothing about sending a push
 * changes whether the email or the SMS goes out, and nothing about a
 * failed push changes whether the booking is confirmed.
 *
 * **Transport: the Expo push service.** The mobile app is Expo (SDK 57),
 * so the app hands over an Expo push token and Expo routes it to FCM
 * (Android) or APNs (iOS). The server never holds Firebase server keys
 * or an APNs certificate. See `providers/expo-push.ts` for the endpoint,
 * the auth scheme and the exact response shape.
 *
 * **Every send is best-effort.** A device token that Expo has never
 * heard of, a push service that is down, a customer with no registered
 * device — none of these is a reason to fail the operation that
 * triggered the notification. The callers in `events.ts` wrap this in
 * their own guard; this module logs and reports rather than throwing
 * for the ordinary "nothing to send" cases, and throws only for a
 * malformed request, which is a programming error.
 */

import { prisma } from '@/lib/db/prisma';
import { getLogger } from '@/lib/logger';
import { isTestEnvironment } from '@/lib/test-env';
import { getExpoPushConfig, sendViaExpoPush } from './providers/expo-push';
import type { PushSendResult } from './providers/types';
import { renderPush, type PushTemplateName } from './push-templates';

const log = getLogger();

/**
 * The Android notification channel the app registers. Android 8+ will
 * not display a notification that names no channel, so the server sends
 * the same id the app creates in `mobile/src/lib/push/notifications.ts`.
 */
export const PUSH_ANDROID_CHANNEL_ID = 'bookings';

/**
 * Send one push to every device a customer has registered.
 *
 * Returns a summary rather than throwing on an empty device list: "this
 * customer has no registered devices" is a normal outcome for every
 * customer who has not installed the app, and it must not be an error.
 */
export const sendPushToCustomer = async <T extends PushTemplateName>({
  customerId,
  template,
  data,
}: {
  customerId: string;
  template: T;
  data: import('./push-templates').PushTemplateDataMap[T];
}): Promise<PushSendResult> => {
  const devices = await prisma.pushDevice.findMany({
    where: { customerId },
    select: { id: true, token: true, platform: true },
  });

  if (devices.length === 0) {
    // Not an error — the majority of customers have never installed the
    // app. Logged at debug so the send is traceable without noise.
    log.debug({ customerId, template }, 'Push skipped — customer has no registered devices');
    return { sent: 0, failed: 0, ids: [], errors: [] };
  }

  const rendered = renderPush({ template, data } as { template: T; data: never });

  const result = await sendViaExpoPush(getExpoPushConfig(), {
    messages: devices.map((device) => ({
      to: device.token,
      title: rendered.title,
      body: rendered.body,
      data: rendered.data,
      sound: 'default',
      channelId: device.platform === 'ANDROID' ? PUSH_ANDROID_CHANNEL_ID : null,
      priority: 'high',
      ttl: 3600,
    })),
  });

  if (result.failed > 0) {
    // `DeviceNotRegistered` is the important one: Expo is telling us the
    // token is dead and will never work again. Keeping it means every
    // future push pays for a request that cannot succeed, so the token
    // is dropped. The row is keyed by token, and the customer's own
    // devices are the only ones removed — a token that belongs to
    // somebody else is never touched.
    const dead = result.errors.filter((error) => error.code === 'DeviceNotRegistered');
    if (dead.length > 0) {
      await prisma.pushDevice.deleteMany({
        where: { token: { in: dead.map((error) => error.token) } },
      });
      if (!isTestEnvironment()) {
        log.info(
          { customerId, template, removed: dead.length },
          'Removed unregistered push devices',
        );
      }
    }

    if (!isTestEnvironment()) {
      log.warn(
        {
          customerId,
          template,
          failed: result.failed,
          codes: result.errors.map((error) => error.code).filter(Boolean),
        },
        'Some push notifications were rejected',
      );
    }
  }

  return result;
};
