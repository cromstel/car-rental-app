/**
 * Vonage (Nexmo) SMS Provider — Phase 2.3
 *
 * Uses @vonage/server-sdk. Requires:
 * - VONAGE_API_KEY
 * - VONAGE_API_SECRET
 * - VONAGE_FROM (sender ID or virtual number)
 *
 * Templates map to SmsTemplate from lib/notifications/sms.ts:
 * - phone-verification-otp
 * - mfa-otp
 * - sos-alert
 * - overdue-return
 */

import type { SmsProvider, NotificationType } from '../../types';
import type { SmsTemplate } from '../../sms';

interface VonageConfig {
  apiKey: string;
  apiSecret: string;
  from: string;
}

const TEMPLATE_BODIES: Record<SmsTemplate, string> = {
  'phone-verification-otp':
    'Your CIT Car Rentals verification code is {{code}}. Valid for 10 minutes.',
  'mfa-otp': 'Your CIT Car Rentals 2FA code is {{code}}. Valid for 5 minutes.',
  'sos-alert':
    'EMERGENCY: Vehicle {{vehicleId}} triggered SOS at {{location}}. Driver: {{driverName}}. Time: {{timestamp}}.',
  'overdue-return':
    'Reminder: Your rental for {{vehicleName}} ({{bookingRef}}) was due back {{hoursOverdue}} hours ago. Please return the vehicle or contact support.',
};

/**
 * Render template with data variables
 */
function renderTemplate(template: SmsTemplate, data: Record<string, unknown>): string {
  let body = TEMPLATE_BODIES[template];
  for (const [key, value] of Object.entries(data)) {
    body = body.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value));
  }
  return body;
}

export const vonageProvider: SmsProvider = {
  id: 'vonage',
  name: 'Vonage',

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const apiKey = process.env.VONAGE_API_KEY;
    const apiSecret = process.env.VONAGE_API_SECRET;
    const from = process.env.VONAGE_FROM;

    if (!apiKey || !apiSecret) {
      return {
        success: false,
        error: 'Vonage credentials not configured (VONAGE_API_KEY, VONAGE_API_SECRET)',
      };
    }

    if (!from) {
      return {
        success: false,
        error: 'VONAGE_FROM is required (sender ID or virtual number)',
      };
    }

    try {
      // Dynamic import to avoid bundling @vonage/server-sdk if not used
      const { Vonage } = await import('@vonage/server-sdk');
      const client = new Vonage({ apiKey, apiSecret });

      const body = renderTemplate(template as SmsTemplate, data);

      const response = await client.sms.send({
        to,
        from,
        text: body,
      });

      return {
        success: true,
        messageId: response.messages[0]?.['message-id'],
      };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown Vonage error';
      return {
        success: false,
        error,
      };
    }
  },

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    const apiKey = config.apiKey as string | undefined;
    const apiSecret = config.apiSecret as string | undefined;
    const from = config.from as string | undefined;

    if (!apiKey || !apiSecret) {
      return { valid: false, error: 'apiKey and apiSecret are required' };
    }

    if (!from) {
      return { valid: false, error: 'from (sender ID or virtual number) is required' };
    }

    try {
      const { Vonage } = await import('@vonage/server-sdk');
      const client = new Vonage({ apiKey, apiSecret });

      // Test by sending a validation message (lightweight)
      const response = await client.sms.send({
        to: '+233555123456', // Ghana test number format
        from,
        text: 'Test message from Vonage provider validation',
      });

      return { valid: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown validation error';
      return { valid: false, error: `@vonage/server-sdk validation failed: ${error}` };
    }
  },
};

export default vonageProvider;
