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

export type EmailProviderName = 'resend' | 'sendgrid' | 'smtp';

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

export type PushProviderName = 'expo-push';

/**
 * One push message, addressed to a single device token.
 *
 * Deliberately NOT a "to" list: the Expo push service returns one ticket
 * per message, and a ticket that fails names the token that failed, so
 * keeping one message per token is what makes a partial failure
 * attributable. A device that cannot receive the push must not drag the
 * other devices' pushes down with it.
 */
export type PushMessage = {
  /** The device's push token (`ExponentPushToken[…]` / `ExpoPushToken[…]`). */
  to: string;
  title: string;
  body: string;
  /**
   * Arbitrary JSON carried alongside the notification. The mobile app
   * reads this to deep-link — e.g. `{ screen: 'booking', bookingId: '…' }`.
   */
  data?: Record<string, string | number | boolean | null>;
  /** The device's notification sound, when the platform configures one. */
  sound?: string | null;
  /** Android notification channel — required on Android 8+ for the
   *  notification to be shown at all. */
  channelId?: string | null;
  /** Expo delivery priority: `default` | `normal` | `high`. */
  priority?: 'default' | 'normal' | 'high';
  /** Seconds the message may sit in Expo's queue before being dropped. */
  ttl?: number;
};

export type PushSendRequest = {
  messages: PushMessage[];
};

export type PushSendError = {
  /** The token the failure belongs to. */
  token: string;
  /** The provider's machine-readable reason, e.g. `DeviceNotRegistered`. */
  code: string | null;
  message: string;
};

export type PushSendResult = {
  /** How many messages the provider accepted. */
  sent: number;
  /** How many messages the provider refused. */
  failed: number;
  /** The provider's ticket ids for the accepted messages. */
  ids: string[];
  /** One entry per refused message. Empty on a clean send. */
  errors: PushSendError[];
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
