import type { PushProvider, SendResult } from '../../types';

/**
 * OneSignal push notification provider — Phase 2.4
 *
 * Uses the OneSignal REST API. Requires:
 * - ONESIGNAL_APP_ID
 * - ONESIGNAL_REST_API_KEY
 *
 * The provider sends push notifications to registered users/devices.
 * User device token mapping is managed separately (e.g., UserDeviceToken table).
 *
 * OneSignal API docs: https://documentation.onesignal.com/docs
 */
export const onesignalProvider: PushProvider = {
  id: 'onesignal',
  name: 'OneSignal',

  async send(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<SendResult> {
    // Dev mode: return mock if no config
    if (!process.env.ONESIGNAL_APP_ID || !process.env.ONESIGNAL_REST_API_KEY) {
      if (process.env.NODE_ENV === 'production') {
        return { success: false, error: 'OneSignal not configured' };
      }
      console.info('[dev oneSignal]', { userId, title, body, data });
      return { success: true, messageId: 'dev-mock-' + Date.now() };
    }

    try {
      const appId = process.env.ONESIGNAL_APP_ID;
      const restApiKey = process.env.ONESIGNAL_REST_API_KEY;

      const bodyData: Record<string, unknown> = {
        app_id: appId,
        included_segments: ['Users'],
        headings: { en: title },
        contents: { en: body },
      };

      if (data && Object.keys(data).length > 0) {
        bodyData.data = data;
      }

      const response = await fetch('https://onesignal.com/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${Buffer.from(`${appId}:${restApiKey}`).toString('base64')}`,
        },
        body: JSON.stringify(bodyData),
      });

      const result = await response.json();

      if (!response.ok) {
        return {
          success: false,
          error: result.error?.message || 'Unknown OneSignal error',
        };
      }

      return {
        success: true,
        messageId: result.id,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown OneSignal error';
      console.error('[OneSignal] Send failed:', errorMessage);

      return { success: false, error: errorMessage };
    }
  },

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    const appId = config.appId as string | undefined;
    const restApiKey = config.restApiKey as string | undefined;

    if (!appId) {
      return { valid: false, error: 'ONESIGNAL_APP_ID is required' };
    }
    if (!restApiKey) {
      return { valid: false, error: 'ONESIGNAL_REST_API_KEY is required' };
    }

    return { valid: true };
  },
};
