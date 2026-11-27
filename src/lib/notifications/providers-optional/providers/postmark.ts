import type { EmailProvider, SendResult, NotificationType } from '@/lib/notifications/types';
import { ExternalServiceError } from '@/lib/errors/ExternalServiceError';
import { ErrorCode } from '@/lib/errors/codes';

/**
 * Postmark email provider implementation.
 * Uses postmark SDK (postmark package).
 * Provider ID: "postmark"
 */
export const postmarkProvider: EmailProvider = {
  id: 'postmark',
  name: 'Postmark',

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<SendResult> {
    try {
      const { default: postmark } = await import('postmark');

      const apiKey = process.env.POSTMARK_API_KEY;
      if (!apiKey) {
        throw new ExternalServiceError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          'POSTMARK_API_KEY is not set — cannot initialize Postmark client',
        );
      }

      const client = new postmark.ServerClient(apiKey);

      // Templates are pre-rendered HTML/text passed via data
      const html = data.html as string | undefined;
      const text = data.text as string | undefined;
      const subject = data.subject as string | undefined;

      if (!html && !text) {
        throw new ExternalServiceError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          'Postmark send: neither html nor text content provided in template data',
        );
      }

      // Build the message - Postmark Message type
      const message: {
        From: string;
        To: string;
        Subject: string;
        HtmlBody?: string;
        TextBody?: string;
        TemplateId?: number;
        TemplateModel?: Record<string, unknown>;
      } = {
        From:
          process.env.POSTMARK_FROM_EMAIL ||
          process.env.NOTIFICATION_EMAIL_FROM ||
          'noreply@citcarrentals.com',
        To: to,
        Subject: subject || `CIT Car Rentals — ${template}`,
      };

      if (html) {
        message.HtmlBody = html;
      }
      if (text) {
        message.TextBody = text;
      }

      // Add template marker if a template name is provided
      if ((data as any).templateId) {
        message.TemplateId = (data as any).templateId;
        message.TemplateModel = data as Record<string, unknown>;
      }

      const response = await client.sendEmail(message);

      return {
        success: true,
        messageId: response.MessageID as string,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown Postmark error';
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
      const apiKey = config.apiKey as string;
      if (!apiKey) {
        return { valid: false, error: 'POSTMARK_API_KEY is required' };
      }

      const { default: postmark } = await import('postmark');
      const client = new postmark.ServerClient(apiKey);

      // Validate by making a lightweight API call - getDeliveryStatistics is a simple call
      await client.getDeliveryStatistics();

      return { valid: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown validation error';
      return { valid: false, error: message };
    }
  },
};
