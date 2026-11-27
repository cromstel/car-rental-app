/**
 * Notification Provider Abstraction Layer — Phase 2.1
 *
 * Core interfaces for configurable notification providers.
 * Admin-configurable via NotificationConfig model in DB (see IMPLEMENTATION_PLAN.md §2.1).
 *
 * All providers implement a uniform interface so the factory can swap them
 * without changing call sites. Templates are resolved via templates.ts.
 */

import type { NotificationType } from './templates';

export type { NotificationType };

export type EmailTemplate =
  | 'verify-email'
  | 'otp-verify-email'
  | 'otp-sign-in'
  | 'otp-password-reset'
  | 'password-reset'
  | 'password-reset-staff'
  | 'booking-confirmation'
  | 'verification-status'
  | 'pickup-reminder'
  | 'return-reminder'
  | 'cancellation-confirmation'
  | 'invoice-due'
  | 'invoice-overdue'
  | 'loyalty-tier-up';

export type SmsTemplate = 'phone-verification-otp' | 'mfa-otp' | 'sos-alert' | 'overdue-return';

export type SendEmailInput = {
  to: string;
  template: EmailTemplate;
  data: Record<string, unknown>;
};

export type SendSmsInput = {
  to: string;
  template: SmsTemplate;
  data: Record<string, unknown>;
};

export type SendPushInput = {
  userId: string;
  template: NotificationType;
  data: Record<string, unknown>;
};

/**
 * Generic notification template interface.
 * Variables listed for validation/documentation; actual substitution happens in templates.ts.
 */
export interface NotificationTemplate {
  /** Email subject line (email-only, ignored by SMS/Push) */
  subject?: string;
  /** Message body with {{variable}} placeholders */
  body: string;
  /** Expected variable names (for validation & admin UI hints) */
  variables: string[];
}

/**
 * Result of a send operation.
 */
export interface SendResult {
  success: boolean;
  /** Provider-specific message ID for tracing */
  messageId?: string;
  /** Human-readable error if failed */
  error?: string;
}

/**
 * Email provider interface.
 * Implementations: SendGrid, Mailgun, Postmark, SMTP, etc.
 */
export interface EmailProvider {
  /** Unique provider identifier (e.g., "sendgrid", "mailgun", "postmark", "smtp") */
  readonly id: string;
  /** Human-readable name for admin UI */
  readonly name: string;
  /** Send an email using a template */
  send(to: string, template: NotificationType, data: Record<string, unknown>): Promise<SendResult>;
  /** Validate provider configuration (called on save/test in admin UI) */
  validateConfig(config: Record<string, unknown>): Promise<{ valid: boolean; error?: string }>;
}

/**
 * SMS provider interface.
 * Implementations: Twilio, Vonage, Plivo, Africa's Talking, etc.
 */
export interface SmsProvider {
  /** Unique provider identifier (e.g., "twilio", "vonage", "plivo", "africastalking") */
  readonly id: string;
  /** Human-readable name for admin UI */
  readonly name: string;
  /** Send an SMS using a template */
  send(to: string, template: NotificationType, data: Record<string, unknown>): Promise<SendResult>;
  /** Validate provider configuration (called on save/test in admin UI) */
  validateConfig(config: Record<string, unknown>): Promise<{ valid: boolean; error?: string }>;
}

/**
 * Push notification provider interface.
 * Implementations: Firebase, OneSignal, etc.
 */
export interface PushProvider {
  /** Unique provider identifier (e.g., "firebase", "onesignal") */
  readonly id: string;
  /** Human-readable name for admin UI */
  readonly name: string;
  /** Send a push notification to a user */
  send(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
  ): Promise<SendResult>;
  /** Validate provider configuration (called on save/test in admin UI) */
  validateConfig(config: Record<string, unknown>): Promise<{ valid: boolean; error?: string }>;
}

/**
 * Union of all provider types for factory registration.
 */
export type NotificationProvider = EmailProvider | SmsProvider | PushProvider;

/**
 * Notification channel types.
 */
export type NotificationChannel = 'EMAIL' | 'SMS' | 'PUSH';

/**
 * Configuration stored in DB (NotificationConfig model).
 * The `config` field holds encrypted credentials + settings.
 */
export interface NotificationConfigRecord {
  id: string;
  channel: NotificationChannel;
  provider: string; // Must match provider.id
  config: Record<string, unknown> | null; // Encrypted at rest
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Context passed to all notification sends for logging/tracing.
 */
export interface NotificationContext {
  /** Notification type being sent */
  type: NotificationType;
  /** Recipient identifier (email, phone, or userId) */
  recipient: string;
  /** Template variables used */
  data: Record<string, unknown>;
  /** Optional correlation ID for tracing across services */
  correlationId?: string;
  /** Timestamp when send was initiated */
  timestamp: Date;
}
