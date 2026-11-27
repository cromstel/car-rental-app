/**
 * Notification Provider Abstraction Layer — Unified Exports
 *
 * Single entry point for all notification-related imports.
 * All types, interfaces, and helpers are re-exported from this module.
 *
 * Usage:
 *   import { EmailProvider, SmsProvider, PushProvider, NotificationType,
 *            NOTIFICATION_TYPES, getProviderForChannel, sendNotification } from
 *            '@/lib/notifications';
 *
 *   // Or individual imports:
 *   import { EmailProvider } from '@/lib/notifications/types';
 *   import { sendNotification } from '@/lib/notifications';
 */

// Re-export core interfaces and types
export type {
  NotificationTemplate,
  SendResult,
  EmailProvider,
  SmsProvider,
  PushProvider,
  NotificationProvider,
  NotificationChannel,
  NotificationConfigRecord,
  NotificationContext,
} from './types';

// Re-export template types and constants
export type { NotificationType } from './templates';
export { NOTIFICATION_TYPES, TEMPLATE_VARIABLES } from './templates';

// Re-export template registry
export {
  getDefaultTemplate,
  getTemplateVariables,
  validateTemplateData,
  renderTemplate,
  DEFAULT_TEMPLATES,
} from './templates';

// Re-export factory functions and provider registry
export {
  registerEmailProvider,
  registerSmsProvider,
  registerPushProvider,
  getProviderForChannel,
  sendNotification,
  validateProviderConfig,
  listNotificationConfigs,
  upsertNotificationConfig,
} from './factory';

// Re-export notification triggers
export {
  triggerBookingConfirmed,
  triggerPaymentReceived,
  triggerOtpEmail,
  triggerOtpSms,
  triggerInvoiceDue,
  triggerInvoiceOverdue,
  triggerCancellationConfirmation,
  triggerRefundProcessed,
  triggerGeofenceAlert,
  triggerSosAlert,
  triggerVerificationApproved,
  triggerVerificationRejected,
  triggerLoyaltyTierUp,
  triggerHandoverReminder,
  triggerReturnReminder,
} from './triggers';
