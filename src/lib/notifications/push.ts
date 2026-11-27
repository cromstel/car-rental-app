/**
 * Push notifications — PRD §6.15. Thin provider-agnostic wrapper so
 * PUSH_NOTIFICATION_KEY (.env.example) can be swapped for a
 * concrete provider (Firebase, OneSignal, …) without touching every
 * call site. No commercial provider is confirmed yet — this ships as a
 * console-logging stub in development and throws clearly if invoked
 * without PUSH_NOTIFICATION_KEY set outside development, so a
 * missing integration fails loudly instead of silently dropping push.
 */

import { prisma } from '@/lib/db/prisma';
import { sendNotification } from '@/lib/notifications/factory';
import type { SendPushInput } from './types';
import type { NotificationType } from './templates';
export type { SendPushInput };

export const sendPush = async ({ userId, template, data }: SendPushInput): Promise<void> => {
  try {
    await sendNotification(prisma, 'PUSH', template as unknown as NotificationType, userId, data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (process.env.NODE_ENV === 'production') {
      throw error;
    }
    // eslint-disable-next-line no-console
    console.error(`[push error] userId=${userId} template=${template} error=${message}`);
  }
};
