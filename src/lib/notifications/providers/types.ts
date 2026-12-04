/**
 * Provider-agnostic contracts for the transactional email and SMS
 * transports — PRD §6.15.
 *
 * The notification modules (`email.ts`, `sms.ts`) decide *what* to send;
 * a provider decides *how* it goes over the wire. Keeping the two apart
 * is what lets the same call site work against Resend today and
 * SendGrid tomorrow, or against Africa's Talking today and a different
 * Ghana aggregator tomorrow, without touching a single caller.
 *
 * Both vendors below were confirmed against their own published API
 * references (see each provider file's header for the exact endpoints and
 * the docs they came from). Nothing here is invented.
 */

export type EmailProviderName = 'resend' | 'sendgrid';

export type SmsProviderName = 'africastalking' | 'arkesel';

export type EmailSendRequest = {
  to: string;
  subject: string;
  html: string;
  /**
   * Plain-text alternative. Not every provider needs it (Resend derives
   * one from the HTML), but SendGrid has no such derivation and a
   * message with no `text/plain` part renders as a blank email in some
   * clients.
   */
  text?: string;
};

export type EmailSendResult = {
  /** The provider's own message id, when it returns one. */
  id: string | null;
};

export type SmsSendRequest = {
  /** E.164 or local Ghanaian format — each provider normalises its own. */
  to: string;
  message: string;
};

export type SmsSendResult = {
  /** The provider's own message id, when it returns one. */
  id: string | null;
  /** The provider's cost/balance line, when it returns one. */
  detail?: string | null;
};

/**
 * A provider failure that carries enough context to be actionable without
 * leaking the credential that caused it.
 */
export class NotificationProviderError extends Error {
  readonly provider: string;

  readonly status: number | null;

  constructor(provider: string, message: string, status: number | null = null) {
    super(`[${provider}] ${message}`);
    this.name = 'NotificationProviderError';
    this.provider = provider;
    this.status = status;
  }
}
