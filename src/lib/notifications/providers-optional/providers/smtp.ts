import type { EmailProvider, SendResult, NotificationType } from '@/lib/notifications/types';
import { ExternalServiceError } from '@/lib/errors/ExternalServiceError';
import { ErrorCode } from '@/lib/errors/codes';

import nodemailer from 'nodemailer';

/**
 * Generic SMTP email provider implementation.
 * Uses nodemailer with configurable SMTP settings.
 * Provider ID: "smtp"
 */
export const smtpProvider: EmailProvider = {
  id: 'smtp',
  name: 'SMTP',

  async send(
    to: string,
    template: NotificationType,
    data: Record<string, unknown>,
  ): Promise<SendResult> {
    try {
      const html = data.html as string | undefined;
      const text = data.text as string | undefined;
      const subject = data.subject as string | undefined;

      if (!html && !text) {
        throw new ExternalServiceError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          'SMTP send: neither html nor text content provided in template data',
        );
      }

      const host = process.env.SMTP_HOST;
      const port = Number(process.env.SMTP_PORT ?? 587);
      const user = process.env.SMTP_USER;
      const pass = process.env.SMTP_PASS;
      const from = process.env.SMTP_FROM || user;

      if (!host || !user || !pass) {
        throw new ExternalServiceError(
          ErrorCode.EXTERNAL_SERVICE_ERROR,
          'SMTP credentials not configured (SMTP_HOST, SMTP_USER, SMTP_PASS)',
        );
      }

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      const info = await transporter.sendMail({
        from,
        to,
        subject: subject || `CIT Car Rentals — ${template}`,
        html,
        text,
      });

      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown SMTP error';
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
      const host = (config.host as string) || process.env.SMTP_HOST;
      const port = Number((config.port as string) || process.env.SMTP_PORT || '587');
      const user = (config.user as string) || process.env.SMTP_USER;
      const pass = (config.pass as string) || process.env.SMTP_PASS;

      if (!host) {
        return { valid: false, error: 'SMTP_HOST is required' };
      }
      if (!user) {
        return { valid: false, error: 'SMTP_USER is required' };
      }
      if (!pass) {
        return { valid: false, error: 'SMTP_PASS is required' };
      }

      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      // Verify connection
      await transporter.verify();

      return { valid: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown validation error';
      return { valid: false, error: message };
    }
  },
};
