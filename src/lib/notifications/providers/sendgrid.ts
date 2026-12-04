import {
  NotificationProviderError,
  type EmailProviderName,
  type EmailSendRequest,
  type EmailSendResult,
} from './types';

/**
 * SendGrid v3 — transactional email, and the fallback for Resend.
 *
 * Confirmed against Twilio's SendGrid API reference (mail-send endpoint):
 *
 *   POST https://api.sendgrid.com/v3/mail/send
 *   Authorization: Bearer <api key>
 *   Content-Type: application/json
 *   { personalizations: [{ to: [{ email }] }], from: { email, name },
 *     subject, content: [{ type: 'text/html', value }] }
 *
 * Success is HTTP **202 with an empty body** — there is no message id to
 * read back, which is why `EmailSendResult.id` is nullable.
 */

const SENDGRID_API_URL = 'https://api.sendgrid.com/v3/mail/send';

export type SendGridConfig = {
  apiKey: string;
  fromEmail: string;
  fromName: string;
};

export const getSendGridConfig = (): SendGridConfig => {
  const apiKey = process.env.NOTIFICATION_EMAIL_PROVIDER_KEY;
  const fromEmail = process.env.NOTIFICATION_EMAIL_FROM;

  if (!apiKey) {
    throw new NotificationProviderError(
      'sendgrid',
      'NOTIFICATION_EMAIL_PROVIDER_KEY is not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  if (!fromEmail) {
    throw new NotificationProviderError(
      'sendgrid',
      'NOTIFICATION_EMAIL_FROM is not set — the sending address must be a verified sender',
    );
  }

  return {
    apiKey,
    fromEmail,
    fromName: process.env.NOTIFICATION_EMAIL_FROM_NAME ?? 'CIT Car Rentals',
  };
};

type SendGridErrorBody = { errors?: { message?: string; field?: string }[] };

export const sendViaSendGrid = async (
  config: SendGridConfig,
  request: EmailSendRequest,
): Promise<EmailSendResult> => {
  const content: { type: string; value: string }[] = [{ type: 'text/html', value: request.html }];
  if (request.text) content.push({ type: 'text/plain', value: request.text });

  const response = await fetch(SENDGRID_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'cit-car-rentals/1.0',
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: request.to }] }],
      from: { email: config.fromEmail, name: config.fromName },
      subject: request.subject,
      content,
    }),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as SendGridErrorBody;
      const first = body.errors?.[0];
      if (first?.message) {
        detail = first.field ? `${first.field}: ${first.message}` : first.message;
      }
    } catch {
      // Keep the status-code detail.
    }
    throw new NotificationProviderError('sendgrid', detail, response.status);
  }

  // 202 Accepted with an empty body — SendGrid returns no message id.
  return { id: null };
};

export const SENDGRID_PROVIDER_NAME: EmailProviderName = 'sendgrid';
