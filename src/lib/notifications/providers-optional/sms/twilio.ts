/**
 * Twilio SMS Provider — Phase 2.3
 *
 * Uses @twilio/sdk (twilio package). Requires:
 * - TWILIO_ACCOUNT_SID
 * - TWILIO_AUTH_TOKEN
 * - TWILIO_MESSAGING_SERVICE_SID (optional, for messaging service)
 *   OR TWILIO_FROM_NUMBER (required if no messaging service)
 *
 * Templates map to SmsTemplate from lib/notifications/sms.ts:
 * - phone-verification-otp
 * - mfa-otp
 * - sos-alert
 * - overdue-return
 */

import type { SmsProvider, NotificationType } from '../../types';
import type { SmsTemplate } from '../../sms';

interface TwilioConfig {
  accountSid: string;
  authToken: string;
  messagingServiceSid?: string;
  fromNumber?: string;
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

export const twilioProvider: SmsProvider = {
  id: 'twilio',
  name: 'Twilio',

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;
    const fromNumber = process.env.TWILIO_FROM_NUMBER;

    if (!accountSid || !authToken) {
      return {
        success: false,
        error: 'Twilio credentials not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)',
      };
    }

    if (!messagingServiceSid && !fromNumber) {
      return {
        success: false,
        error: 'Either TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM_NUMBER must be set',
      };
    }

    try {
      // Dynamic import to avoid bundling Twilio if not used
      const twilio = await import('twilio');
      const client = twilio.default(accountSid, authToken);

      const body = renderTemplate(template as SmsTemplate, data);

      const messageOptions: Record<string, unknown> = {
        to,
        body,
      };

      if (messagingServiceSid) {
        messageOptions.messagingServiceSid = messagingServiceSid;
      } else {
        messageOptions.from = fromNumber!;
      }

      const message = await client.messages.create(messageOptions as any);

      return {
        success: true,
        messageId: message.sid,
      };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown Twilio error';
      return {
        success: false,
        error,
      };
    }
  },

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    const accountSid = config.accountSid as string | undefined;
    const authToken = config.authToken as string | undefined;
    const messagingServiceSid = config.messagingServiceSid as string | undefined;
    const fromNumber = config.fromNumber as string | undefined;

    if (!accountSid || !authToken) {
      return { valid: false, error: 'accountSid and authToken are required' };
    }

    if (!messagingServiceSid && !fromNumber) {
      return { valid: false, error: 'Either messagingServiceSid or fromNumber is required' };
    }

    try {
      const twilio = await import('twilio');
      const client = twilio.default(accountSid, authToken);

      // Test by fetching the account (lightweight)
      await client.api.accounts(accountSid).fetch();

      return { valid: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown validation error';
      return { valid: false, error: `Twilio validation failed: ${error}` };
    }
  },
};

export default twilioProvider;
