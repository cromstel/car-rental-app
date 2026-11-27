import type { EmailProvider, SendResult, NotificationType } from '@/lib/notifications/types';
import { ExternalServiceError } from '@/lib/errors/ExternalServiceError';
import { ErrorCode } from '@/lib/errors/codes';

import formData from 'form-data';
import Mailgun from 'mailgun.js';

/**
 * Mailgun email provider implementation.
 * Uses mailgun.js v14 with form-data for multipart encoding.
 * Provider ID: "mailgun"
 */
export const mailgunProvider: EmailProvider = {
  id: 'mailgun',
  name: 'Mailgun',

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<SendResult> {
    try {
      const mg = new Mailgun(formData);

      const domain = process.env.MAILGUN_DOMAIN;
      const apiKey = process.env.MAILGUN_API_KEY;

      if (!domain || !apiKey) {
        throw new ExternalServiceError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          'MAILGUN_DOMAIN and MAILGUN_API_KEY must both be set to use Mailgun provider',
        );
      }

      const client = mg.client({ username: 'api', key: apiKey });

      // Templates are pre-rendered HTML/text passed via data
      const html = data.html as string | undefined;
      const text = data.text as string | undefined;
      const subject = data.subject as string | undefined;

      if (!html && !text) {
        throw new ExternalServiceError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          'Mailgun send: neither html nor text content provided in template data',
        );
      }

      // Build message data - match MailgunMessageData structure
      const messageData: {
        from: string;
        to: string;
        subject: string;
        html?: string;
        text?: string;
      } = {
        from: `CIT Car Rentals <mailgun@${domain}>`,
        to,
        subject: subject || `CIT Car Rentals — ${template}`,
      };

      if (html) messageData.html = html;
      if (text) messageData.text = text;

      // Also allow custom Mailgun options via data
      const customOptions = data.mailgunOptions as Record<string, unknown> | undefined;
      if (customOptions) {
        Object.assign(messageData, customOptions);
      }

      // Use type assertion for Mailgun's API
      const response = await client.messages.create(domain, messageData as any);

      return {
        success: true,
        messageId: response.id as string,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Mailgun error';
      return {
        success: false,
        error: message,
      };
    }
  },

  async validateConfig(
    config: Record<string, unknown>,
  ): Promise<{ valid: boolean; error?: string }> {
    try {
      const domain = config.domain as string;
      const apiKey = config.apiKey as string;

      if (!domain) {
        return { valid: false, error: 'MAILGUN_DOMAIN is required' };
      }
      if (!apiKey) {
        return { valid: false, error: 'MAILGUN_API_KEY is required' };
      }

      // Validate by making a lightweight API call
      const mg = new Mailgun(formData);
      const client = mg.client({ username: 'api', key: apiKey });
      await client.messages.create(domain, {
        from: `test <mailgun@${domain}>`,
        to: 'test@example.com',
        subject: 'Test',
        text: 'Test',
      });

      return { valid: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown validation error';
      return { valid: false, error: message };
    }
  },
};
