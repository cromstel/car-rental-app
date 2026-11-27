import sgMail from '@sendgrid/mail';
import type { NotificationPayload, NotificationResult } from '../types';

export const sendSendgridNotification = async (payload: NotificationPayload): Promise<NotificationResult> => {
  const apiKey = process.env.SENDGRID_API_KEY;
  if (!apiKey) {
    throw new Error('SENDGRID_API_KEY is not configured');
  }

  sgMail.setApiKey(apiKey);

  const { to, subject, template, html, text, data = {} } = payload;
  const sendgridOptions = (data as { sendgridOptions?: Record<string, unknown> }).sendgridOptions || {};

  const msg = {
    to,
    from:
      process.env.SENDGRID_FROM_EMAIL ||
      process.env.NOTIFICATION_EMAIL_FROM ||
      'noreply@citcarrentals.com',
    subject: subject || `CIT Car Rentals — ${template}`,
    html,
    text,
    ...sendgridOptions,
  };

  try {
    const [response] = await sgMail.send(msg as any);
    return {
      success: true,
      messageId: response.headers['x-message-id'] as string,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown SendGrid error',
    };
  }
};
