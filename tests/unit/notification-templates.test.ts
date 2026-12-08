import { describe, expect, it } from 'vitest';

import { estimateSegments, renderSms } from '@/lib/notifications/sms-templates';
import { getSmtpConfig } from '@/lib/notifications/providers/smtp';
import {
  renderEmailTemplate,
  escapeHtml,
  safeUrl,
  sanitizeSubject,
} from '@/lib/notifications/templates';
import { gradeBreachSeverity } from '@/lib/notifications/severity';

/**
 * The notification wording and the alert grading.
 *
 * These are the parts of the notification layer that are pure functions
 * and therefore the only parts a unit test can pin down without a
 * database, a provider or a running app. What is asserted here is the
 * behaviour that was actually got wrong during wiring, not a snapshot of
 * the strings:
 *
 *  - a pre-pickup reminder must NOT reuse the overdue-return wording
 *    ("was due for return ... Please return it now"), which tells a
 *    customer who has not yet collected the car that the car is
 *    overdue;
 *  - a pre-due return reminder must not use "Please return it now"
 *    either, for the same reason one day early;
 *  - a breach with no measurable distance must grade as the band that
 *    gets looked at, not the quiet one.
 */

describe('pickup-reminder SMS', () => {
  const message = renderSms({
    template: 'pickup-reminder',
    data: {
      vehicle: 'Toyota Corolla (GR-1234-26)',
      pickupDate: '2026-09-10',
      branchName: 'Accra Main Branch',
    },
  });

  it('states the pickup date, the vehicle and the branch', () => {
    expect(message).toContain('2026-09-10');
    expect(message).toContain('Toyota Corolla (GR-1234-26)');
    expect(message).toContain('Accra Main Branch');
  });

  it('tells the customer what to bring', () => {
    expect(message).toContain('licence');
    expect(message).toContain('Ghana Card');
  });

  it('does not read as an overdue notice', () => {
    // The bug this guards: reusing the overdue-return template, whose
    // wording ("was due for return ... Please return it now") tells a
    // customer who has not yet collected the car that it is overdue.
    expect(message).not.toContain('was due for return');
    expect(message).not.toContain('Please return it now');
    expect(message).not.toContain('overdue');
  });

  it('fits in a single SMS segment', () => {
    expect(estimateSegments(message)).toBe(1);
  });
});

describe('return-reminder SMS', () => {
  const message = renderSms({
    template: 'return-reminder',
    data: {
      vehicle: 'Toyota Corolla (GR-1234-26)',
      returnDate: '2026-09-13',
      branchName: 'Accra Main Branch',
    },
  });

  it('states the due date, the vehicle and the branch', () => {
    expect(message).toContain('2026-09-13');
    expect(message).toContain('Toyota Corolla (GR-1234-26)');
    expect(message).toContain('Accra Main Branch');
  });

  it('does not tell the customer to return it now, before it is due', () => {
    expect(message).not.toContain('Please return it now');
    expect(message).not.toContain('was due for return');
  });

  it('offers a way to ask for more time', () => {
    expect(message).toContain('Contact the branch');
  });

  it('fits in a single SMS segment', () => {
    expect(estimateSegments(message)).toBe(1);
  });
});

describe('gradeBreachSeverity — geofence alert banding', () => {
  it('grades a breach well outside the fence as HIGH', () => {
    expect(gradeBreachSeverity(25)).toBe('HIGH');
    expect(gradeBreachSeverity(10)).toBe('HIGH');
  });

  it('grades a breach of a kilometre or more as MEDIUM', () => {
    expect(gradeBreachSeverity(1)).toBe('MEDIUM');
    expect(gradeBreachSeverity(9.9)).toBe('MEDIUM');
  });

  it('grades a breach just past the line as LOW', () => {
    expect(gradeBreachSeverity(0.5)).toBe('LOW');
    expect(gradeBreachSeverity(0)).toBe('LOW');
  });

  it('grades an unmeasured breach as HIGH, not LOW', () => {
    // An unquantified breach is not evidence of a small breach, and the
    // safe default for an alert is the one that gets looked at.
    expect(gradeBreachSeverity(null)).toBe('HIGH');
    expect(gradeBreachSeverity(undefined)).toBe('HIGH');
  });
});

describe('email templates — the fields the wiring depends on', () => {
  it('puts the invoice due date in the invoice email', () => {
    // `calculateInvoiceDueDate` (lib/payments/invoice.ts) makes the date
    // business-day-aware, so it is the substantive part of "your invoice
    // is due" and cannot be left out of the body.
    const { html } = renderEmailTemplate({
      template: 'invoice-due',
      data: { invoiceId: 'INV-9', amountGhs: 1200, dueDate: '2026-12-31' },
    });
    expect(html).toContain('2026-12-31');
    expect(html).toContain('1200');
  });

  it('puts the refund status and instruction in the cancellation email', () => {
    const { html } = renderEmailTemplate({
      template: 'cancellation-confirmation',
      data: {
        bookingId: 'BK-1',
        policyTier: 'FEE_5PCT',
        refundAmountGhs: 150,
        refundStatus: 'PENDING',
        refundInstruction: 'Your refund will be processed to your card.',
      },
    });
    expect(html).toContain('PENDING');
    expect(html).toContain('Your refund will be processed to your card.');
    expect(html).toContain('150');
  });

  it('escapes customer-influenced values', () => {
    const { html } = renderEmailTemplate({
      template: 'booking-confirmation',
      data: {
        bookingId: '<script>alert(1)</script>',
        vehicleName: '"><img src=x onerror=alert(1)>',
        startDate: '2026-09-10',
        endDate: '2026-09-13',
      },
    });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&#60;script&#62;');
  });

  it('strips control characters from a subject line', () => {
    const { subject } = renderEmailTemplate({
      template: 'booking-confirmation',
      data: {
        bookingId: 'BK-1\r\nBcc: attacker@example.com',
        startDate: '2026-09-10',
        endDate: '2026-09-13',
      },
    });
    expect(subject).not.toContain('\r');
    expect(subject).not.toContain('\n');
  });
});

describe('email helpers', () => {
  it('escapes the five HTML-significant characters', () => {
    expect(escapeHtml(`<>&"'`)).toBe(`&#60;&#62;&#38;&#34;&#${39};`);
  });

  it('renders a null or undefined value as an empty string', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('refuses a javascript: or data: link target', () => {
    expect(safeUrl('javascript:alert(1)')).toBe('#');
    expect(safeUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe('#');
  });

  it('scopes an absolute link to the app origin when one is given', () => {
    expect(safeUrl('https://evil.example.com/reset', 'https://app.example.com')).toBe('#');
    expect(safeUrl('https://app.example.com/reset', 'https://app.example.com')).toBe(
      'https://app.example.com/reset',
    );
  });

  it('caps a subject line at its limit', () => {
    expect(sanitizeSubject('a'.repeat(200)).length).toBe(120);
  });
});

describe('SMTP provider config', () => {
  it('throws when SMTP_HOST is not set', () => {
    const originalHost = process.env.SMTP_HOST;
    const originalFrom = process.env.NOTIFICATION_EMAIL_FROM;
    delete process.env.SMTP_HOST;
    delete process.env.NOTIFICATION_SMTP_HOST;
    delete process.env.NOTIFICATION_EMAIL_FROM;

    expect(() => getSmtpConfig()).toThrow();

    if (originalHost) process.env.SMTP_HOST = originalHost;
    if (originalFrom) process.env.NOTIFICATION_EMAIL_FROM = originalFrom;
  });
});
