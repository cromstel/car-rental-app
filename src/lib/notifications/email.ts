/**
 * Notifications — PRD §6.15. Thin provider-agnostic wrapper so
 * NOTIFICATION_EMAIL_PROVIDER_KEY (.env.example) can be swapped for a
 * concrete provider (Resend, SES, Postmark, …) without touching every
 * call site. No commercial provider is confirmed yet — this ships as a
 * console-logging stub in development and throws clearly if invoked
 * without NOTIFICATION_EMAIL_PROVIDER_KEY set outside development.
 */

import {
  renderEmailTemplate,
  sanitizeSubject,
  type TemplateDataMap,
  type TemplateRequest,
} from './templates';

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

export const sendEmail = async <T extends EmailTemplate>({
  to,
  template,
  data,
}: SendEmailInput<T>): Promise<void> => {
  const providerKey = process.env.NOTIFICATION_EMAIL_PROVIDER_KEY;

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
    return;
  }

  // TODO: wire the confirmed email provider here (Resend / SendGrid /
  // Postmark) — this stays the single call site. `rendered.subject` and
  // `rendered.html` above are what that provider should send.
  throw new Error('Email provider integration not yet implemented — see TODO above');
};
