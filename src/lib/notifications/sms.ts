/**
 * SMS notifications — PRD §6.1 (phone OTP verification, doubles as MoMo
 * number confirmation), §6.15. Same provider-agnostic-stub approach as
 * lib/notifications/email.ts — see that file's header for why.
 */

export type SmsTemplate = 'phone-verification-otp' | 'mfa-otp' | 'sos-alert' | 'overdue-return';

export type SendSmsInput = {
  to: string;
  template: SmsTemplate;
  data: Record<string, unknown>;
};

export const sendSms = async ({ to, template, data }: SendSmsInput): Promise<void> => {
  const providerKey = process.env.NOTIFICATION_SMS_PROVIDER_KEY;

  if (!providerKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'NOTIFICATION_SMS_PROVIDER_KEY is not set — cannot send SMS in production (.env.example, IMPLEMENT.md §4)',
      );
    }
    // eslint-disable-next-line no-console
    console.info(`[dev sms] to=${to} template=${template}`, data);
    return;
  }

  // TODO: wire the confirmed SMS provider here once selected (PRD §12 does
  // not name one yet). Ghana MNO delivery (MTN/Vodafone/AirtelTigo) is the
  // relevant constraint when picking one. Keep this the single call site.
  throw new Error('SMS provider integration not yet implemented — see TODO above');
};
