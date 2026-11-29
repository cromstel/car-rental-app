/**
 * Module 3: Automated Notification & Reminder Dispatcher
 * Manages automated triggers for booking confirmations, pre-pickup/return reminders, and invoice notifications.
 */

import { sendEmail, type EmailTemplate } from '@/lib/notifications/email';
import { sendSms, type SmsTemplate } from '@/lib/notifications/sms';

export type DispatchReminderInput = {
  recipientEmail: string;
  recipientPhone?: string;
  template: EmailTemplate;
  smsTemplate?: SmsTemplate;
  data: Record<string, unknown>;
};

export const dispatchNotification = async (input: DispatchReminderInput): Promise<void> => {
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
