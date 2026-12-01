/**
 * Module 3: Automated Notification & Reminder Dispatcher
 * Manages automated triggers for booking confirmations, pre-pickup/return reminders, and invoice notifications.
 */

import { sendEmail, type EmailTemplate } from '@/lib/notifications/email';
import type { TemplateDataMap } from '@/lib/notifications/templates';
import { sendSms, type SmsTemplate } from '@/lib/notifications/sms';

/**
 * The email template and the data that goes with it are tied together, so
 * dispatching a template without its required fields is a compile error
 * rather than an email containing "undefined".
 */
export type DispatchReminderInput<T extends EmailTemplate = EmailTemplate> = {
  recipientEmail: string;
  recipientPhone?: string;
  template: T;
  smsTemplate?: SmsTemplate;
  data: TemplateDataMap[T];
};

export const dispatchNotification = async <T extends EmailTemplate>(
  input: DispatchReminderInput<T>,
): Promise<void> => {
  // Send email notification
  await sendEmail({
    to: input.recipientEmail,
    template: input.template,
    data: input.data,
  });

  // Send SMS notification if phone number is provided
  if (input.recipientPhone && input.smsTemplate) {
    await sendSms({
      to: input.recipientPhone,
      template: input.smsTemplate,
      data: input.data,
    });
  }
};
