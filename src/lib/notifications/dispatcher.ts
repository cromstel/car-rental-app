/**
 * Module 3: Automated Notification & Reminder Dispatcher
 * Manages automated triggers for booking confirmations, pre-pickup/return reminders, and invoice notifications.
 *
 * The email and the SMS are typed SEPARATELY. An email template and an
 * SMS template that go together do not carry the same payload — a
 * `booking-confirmation` email needs the booking id, dates and vehicle,
 * while the SMS that accompanies it needs only the vehicle and the return
 * date. Tying both to one `data` object forced one of the two to carry
 * fields it does not use, and every one of those fields was a chance to
 * send "undefined" to a customer.
 */

import { sendEmail, type EmailTemplate } from '@/lib/notifications/email';
import type { TemplateDataMap } from '@/lib/notifications/templates';
import { sendSms, type SmsTemplate } from '@/lib/notifications/sms';
import type { SmsTemplateDataMap } from '@/lib/notifications/sms-templates';

export type DispatchReminderInput<
  TEmail extends EmailTemplate = EmailTemplate,
  TSms extends SmsTemplate = SmsTemplate,
> = {
  recipientEmail: string;
  recipientPhone?: string;
  template: TEmail;
  /** The SMS variant that accompanies the email. Omit to send email only. */
  smsTemplate?: TSms;
  /** Payload for the email template. */
  data: TemplateDataMap[TEmail];
  /** Payload for the SMS template. Required whenever `smsTemplate` is set. */
  smsData?: SmsTemplateDataMap[TSms];
};

export const dispatchNotification = async <TEmail extends EmailTemplate, TSms extends SmsTemplate>(
  input: DispatchReminderInput<TEmail, TSms>,
): Promise<void> => {
  // Send email notification
  await sendEmail({
    to: input.recipientEmail,
    template: input.template,
    data: input.data,
  });

  // Send SMS notification if phone number is provided
  if (input.recipientPhone && input.smsTemplate) {
    if (!input.smsData) {
      throw new Error(
        `dispatchNotification: smsTemplate "${input.smsTemplate}" was given without smsData — the SMS would read "undefined"`,
      );
    }
    await sendSms({
      to: input.recipientPhone,
      template: input.smsTemplate,
      data: input.smsData,
    });
  }
};
