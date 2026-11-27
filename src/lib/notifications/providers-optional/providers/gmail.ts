import type { EmailProvider, SendResult, NotificationType } from '@/lib/notifications/types';
import { ExternalServiceError } from '@/lib/errors/ExternalServiceError';
import { ErrorCode } from '@/lib/errors/codes';

import nodemailer from 'nodemailer';

/**
 * Gmail SMTP email provider implementation.
 * Uses nodemailer with Gmail OAuth2 or App Password authentication.
 * Provider ID: "gmail"
 */
export const gmailProvider: EmailProvider = {
  id: 'gmail',
  name: 'Gmail (SMTP)',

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
          'Gmail send: neither html nor text content provided in template data',
        );
      }

      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: process.env.GMAIL_USER,
          pass: process.env.GMAIL_APP_PASSWORD,
        },
      });

      const info = await transporter.sendMail({
        from: process.env.GMAIL_USER,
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
      const message = error instanceof Error ? error.message : 'Unknown Gmail error';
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
      const user = (config.user as string) || process.env.GMAIL_USER;
      const pass = (config.pass as string) || process.env.GMAIL_APP_PASSWORD;

      if (!user) {
        return { valid: false, error: 'GMAIL_USER is required' };
      }
      if (!pass) {
        return {
          valid: false,
          error: 'GMAIL_APP_PASSWORD is required (use an App Password, not your regular password)',
        };
      }

      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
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
