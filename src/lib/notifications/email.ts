/**
 * Notifications — PRD §6.15. Thin provider-agnostic wrapper so
 * NOTIFICATION_EMAIL_PROVIDER_KEY (.env.example) can be swapped for a
 * concrete provider (Resend, SES, Postmark, …) without touching every
 * call site. No commercial provider is confirmed yet — this ships as a
 * console-logging stub in development and throws clearly if invoked
 * without NOTIFICATION_EMAIL_PROVIDER_KEY set outside development, so a
 * missing integration fails loudly instead of silently dropping mail.
 */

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

export type SendEmailInput = {
  to: string;
  template: EmailTemplate;
  data: Record<string, unknown>;
};

export const sendEmail = async ({ to, template, data }: SendEmailInput): Promise<void> => {
  const providerKey = process.env.NOTIFICATION_EMAIL_PROVIDER_KEY;

  if (!providerKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'NOTIFICATION_EMAIL_PROVIDER_KEY is not set — cannot send email in production (.env.example, IMPLEMENT.md §4)',
      );
    }
    // eslint-disable-next-line no-console
    console.info(`[dev email] to=${to} template=${template}`, data);
    return;
  }

  // TODO: wire the confirmed email provider here once selected (PRD §12
  // does not name one yet — only that email/SMS/push notifications are
  // required, §6.15). Keep this the single call site.
  throw new Error('Email provider integration not yet implemented — see TODO above');
};
