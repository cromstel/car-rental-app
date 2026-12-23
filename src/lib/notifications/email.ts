/**
 * Notifications — PRD §6.15. Thin provider-agnostic wrapper so
 * NOTIFICATION_EMAIL_PROVIDER_KEY (.env.example) can be swapped for a
 * concrete provider (Resend, SendGrid, …) without touching every call
 * site.
 *
 * **Provider selection.** `NOTIFICATION_EMAIL_PROVIDER` names the
 * transport — `resend` (default) or `sendgrid`. Both were implemented
 * against their own published API references; see
 * `lib/notifications/providers/*.ts` for the exact endpoints and the
 * docs each was confirmed from.
 *
 * With no provider key set, this stays a console-logging stub in
 * development and throws clearly outside it, exactly as before.
 */

import {
  renderEmailTemplate,
  sanitizeSubject,
  type TemplateDataMap,
  type TemplateRequest,
} from './templates';
import { getResendConfig, sendViaResend } from './providers/resend';
import { getSendGridConfig, sendViaSendGrid } from './providers/sendgrid';
import { getSmtpConfig, sendViaSmtp } from './providers/smtp';
import {
  NotificationProviderError,
  type EmailProviderName,
  type EmailSendResult,
} from './providers/types';

export type EmailTemplate = {
  [K in keyof TemplateDataMap]: K;
}[keyof TemplateDataMap];

export type SendEmailInput<T extends EmailTemplate = EmailTemplate> = {
  to: string;
  template: T;
  data: TemplateDataMap[T];
};

/**
 * Load an admin-edited override for a template, falling back to the
 * built-in default when none exists.
 *
 * The `EmailTemplateSetting` table holds per-template subject/html
 * overrides. A missing row, an empty table, or a database failure must all
 * fall back to the built-in template rather than blocking the email —
 * notification delivery is never allowed to fail because an optional
 * override could not be read.
 */
const resolveTemplateOverride = async (
  template: EmailTemplate,
): Promise<{ subject: string; htmlBody: string } | null> => {
  try {
    // Imported lazily on purpose: `src/lib/db/prisma.ts` throws at module
    // load when DATABASE_URL is unset, and a top-level import here would
    // make every consumer of the notification helpers (including tests
    // that never touch the database) require a configured database.
    const { prisma } = await import('@/lib/db/prisma');
    const setting = await prisma.emailTemplateSetting.findUnique({
      where: { templateKey: template },
      select: { subject: true, htmlBody: true },
    });
    if (!setting) return null;
    if (!setting.subject.trim() || !setting.htmlBody.trim()) return null;
    // The admin-authored subject still gets header-injection protection —
    // an override is trusted for HTML content, but a newline in a subject
    // would break the mail headers.
    return { subject: sanitizeSubject(setting.subject), htmlBody: setting.htmlBody };
  } catch {
    // The table may not exist yet (pre-migration), the DB may be
    // unreachable, or DATABASE_URL may not be set — the built-in default
    // is always a valid fallback.
    return null;
  }
};

/** The plain-text alternative to the HTML body, for clients that need one. */
const toPlainText = (html: string): string =>
  html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const resolveProviderName = (): EmailProviderName => {
  const configured = (process.env.NOTIFICATION_EMAIL_PROVIDER ?? 'resend').toLowerCase();
  if (configured === 'sendgrid') return 'sendgrid';
  if (configured === 'resend') return 'resend';
  if (configured === 'smtp') return 'smtp';
  throw new NotificationProviderError(
    'email',
    `NOTIFICATION_EMAIL_PROVIDER="${configured}" is not a supported provider (resend | sendgrid | smtp)`,
  );
};

export const sendEmail = async <T extends EmailTemplate>({
  to,
  template,
  data,
}: SendEmailInput<T>): Promise<EmailSendResult> => {
  const emailProvider = resolveProviderName();
  const providerKey =
    emailProvider === 'smtp'
      ? process.env.SMTP_HOST ||
        process.env.NOTIFICATION_SMTP_HOST ||
        process.env.NOTIFICATION_EMAIL_PROVIDER_KEY
      : process.env.NOTIFICATION_EMAIL_PROVIDER_KEY;

  // Built-in template first, so the returned html is always well-formed
  // even when an override is in play.
  const fallback = renderEmailTemplate(
    { template, data } as TemplateRequest,
    process.env.BETTER_AUTH_URL,
  );
  const override = await resolveTemplateOverride(template);
  const rendered = override ? { subject: override.subject, html: override.htmlBody } : fallback;

  if (!providerKey) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'NOTIFICATION_EMAIL_PROVIDER_KEY is not set — cannot send email in production (.env.example, IMPLEMENT.md §4)',
      );
    }
    // eslint-disable-next-line no-console
    console.info(`[dev email] to=${to} subject="${rendered.subject}" template=${template}`, data);
    return { id: null };
  }

  const request = {
    to,
    subject: rendered.subject,
    html: rendered.html,
    text: toPlainText(rendered.html),
  };

  if (emailProvider === 'sendgrid') {
    return sendViaSendGrid(getSendGridConfig(), request);
  }
  if (emailProvider === 'smtp') {
    return sendViaSmtp(getSmtpConfig(), request);
  }
  return sendViaResend(getResendConfig(), request);
};
