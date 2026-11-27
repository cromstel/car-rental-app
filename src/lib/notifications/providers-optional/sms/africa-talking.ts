/**
 * Africa's Talking SMS Provider — Phase 2.3
 *
 * Uses africastalking SDK. Requires:
 * - AFRICAS_TALKING_USERNAME
 * - AFRICAS_TALKING_API_KEY
 * - AFRICAS_TALKING_SENDER_ID (sender ID or short code)
 *
 * Templates map to SmsTemplate from lib/notifications/sms.ts:
 * - phone-verification-otp
 * - mfa-otp
 * - sos-alert
 * - overdue-return
 */

import type { SmsProvider, NotificationType } from '../../types';
import type { SmsTemplate } from '../../sms';

interface AfricaTalkingConfig {
  username: string;
  apiKey: string;
  senderId: string;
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

export const africaTalkingProvider: SmsProvider = {
  id: 'africastalking',
  name: "Africa's Talking",

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const username = process.env.AFRICAS_TALKING_USERNAME;
    const apiKey = process.env.AFRICAS_TALKING_API_KEY;
    const senderId = process.env.AFRICAS_TALKING_SENDER_ID;

    if (!username || !apiKey) {
      return {
        success: false,
        error:
          "Africa's Talking credentials not configured (AFRICAS_TALKING_USERNAME, AFRICAS_TALKING_API_KEY)",
      };
    }

    if (!senderId) {
      return {
        success: false,
        error: 'AFRICAS_TALKING_SENDER_ID is required (sender ID or short code)',
      };
    }

    try {
      // Dynamic import to avoid bundling africastalking if not used
      const africastalking = await import('africastalking');
      const client = africastalking.default({
        username,
        apiKey,
      });

      const smsService = client.SMS;

      const body = renderTemplate(template as SmsTemplate, data);

      const response = await smsService.send({
        to,
        sender: senderId,
        text: body,
      });

      return {
        success: true,
        messageId: response?.id?.toString(),
      };
    } catch (err) {
      const error = err instanceof Error ? err.message : "Unknown Africa's Talking error";
      return {
        success: false,
        error,
      };
    }
  },

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    const username = config.username as string | undefined;
    const apiKey = config.apiKey as string | undefined;
    const senderId = config.senderId as string | undefined;

    if (!username || !apiKey) {
      return { valid: false, error: 'username and apiKey are required' };
    }

    if (!senderId) {
      return { valid: false, error: 'senderId is required' };
    }

    try {
      const africastalking = await import('africastalking');
      const client = africastalking.default({
        username,
        apiKey,
      });

      const smsService = client.SMS;

      // Test by sending a test message (short and harmless)
      const response = await smsService.send({
        to: '+233555123456', // Ghana test number format
        sender: senderId,
        text: "Test message from Africa's Talking provider validation",
      });

      return { valid: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Unknown validation error';
      return { valid: false, error: `Africa's Talking validation failed: ${error}` };
    }
  },
};

export default africaTalkingProvider;
