import {
  NotificationProviderError,
  type EmailProviderName,
  type EmailSendRequest,
  type EmailSendResult,
} from './types';

/**
 * Resend — transactional email.
 *
 * Confirmed against Resend's own API reference (send-email endpoint and
 * the errors/rate-limit pages) rather than assumed:
 *
 *   POST https://api.resend.com/emails
 *   Authorization: Bearer <api key>
 *   Content-Type: application/json
 *   { from, to, subject, html, text?, cc?, bcc?, reply_to?, headers?, tags? }
 *
 * Success is HTTP 200 with `{ "id": "…" }`. Errors are
 * `{ name, message, statusCode }`. There is no API version header — the
 * docs state there is no versioning scheme — so none is sent.
 *
 * A `User-Agent` header IS sent, deliberately: Resend rejects requests
 * that arrive without one with a 403, and the default Node `fetch` agent
 * string is not guaranteed to survive every proxy in front of us.
 */

const RESEND_API_URL = 'https://api.resend.com/emails';

export type ResendConfig = {
  apiKey: string;
  /** The verified sending address, e.g. `CIT Car Rentals <bookings@citgroup.com>`. */
  from: string;
};

export const getResendConfig = (): ResendConfig => {
  const apiKey = process.env.NOTIFICATION_EMAIL_PROVIDER_KEY;
  const from = process.env.NOTIFICATION_EMAIL_FROM;

  if (!apiKey) {
    throw new NotificationProviderError(
      'resend',
      'NOTIFICATION_EMAIL_PROVIDER_KEY is not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  if (!from) {
    throw new NotificationProviderError(
      'resend',
      'NOTIFICATION_EMAIL_FROM is not set — the sending address must be a domain verified in Resend',
    );
  }

  return { apiKey, from };
};

type ResendErrorBody = { name?: string; message?: string; statusCode?: number };

export const sendViaResend = async (
  config: ResendConfig,
  request: EmailSendRequest,
): Promise<EmailSendResult> => {
  const response = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': 'cit-car-rentals/1.0',
    },
    body: JSON.stringify({
      from: config.from,
      to: [request.to],
      subject: request.subject,
      html: request.html,
      ...(request.text ? { text: request.text } : {}),
    }),
  });

  if (!response.ok) {
    let detail = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as ResendErrorBody;
      if (body.message) detail = `${body.name ?? 'Error'}: ${body.message}`;
    } catch {
      // A non-JSON error body (a proxy error page, a gateway timeout) is
      // still an error — the status code alone is the detail we have.
    }
    throw new NotificationProviderError('resend', detail, response.status);
  }

  const body = (await response.json()) as { id?: string };
  return { id: body.id ?? null };
};

export const RESEND_PROVIDER_NAME: EmailProviderName = 'resend';
