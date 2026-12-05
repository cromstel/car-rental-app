import type { EmailTemplate } from './email';

/**
 * Email templates — PRD §6.15.
 *
 * Every template is rendered as raw HTML, so all interpolated values MUST be
 * escaped first. Several of them are customer-influenced (vehicle names,
 * verification reasons) and two are URLs rendered into `href` attributes —
 * unescaped, those are an HTML/URL injection vector.
 */

/** Escape a value for interpolation into HTML element content or attributes. */
export const escapeHtml = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&#38;')
    .replace(/</g, '&#60;')
    .replace(/>/g, '&#62;')
    .replace(/"/g, '&#34;')
    .replace(/'/g, '&#39;');
};

/**
 * Validate a link target before it is placed in an `href`.
 *
 * Only absolute http(s) URLs and site-relative paths are allowed — this
 * blocks `javascript:` and `data:` URLs (both of which execute in an email
 * client) and prevents a crafted value from breaking out of the attribute.
 */
export const safeUrl = (value: unknown, appOrigin?: string): string => {
  if (typeof value !== 'string' || value.trim() === '') return '#';

  const candidate = value.trim();

  // Site-relative path (e.g. "/reset-password?token=...") — safe as-is, but
  // reject control characters and quote characters that could escape the
  // attribute before escaping.
  if (candidate.startsWith('/')) {
    if (/[\r\n"'<>]/.test(candidate)) return '#';
    return escapeHtml(candidate);
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return '#';
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '#';

  // When the app origin is known, only allow links back to our own domain —
  // a reset link pointing at an attacker-controlled host is a phishing
  // vector even with an https scheme.
  if (appOrigin) {
    try {
      const allowed = new URL(appOrigin);
      if (parsed.origin !== allowed.origin) return '#';
    } catch {
      // An unparseable origin means we cannot scope the link — fall back to
      // allowing any http(s) URL rather than silently dropping every link.
    }
  }

  return escapeHtml(parsed.toString());
};

/**
 * Sanitise a subject line: strip CR/LF (header injection) and cap length so
 * a long value cannot break mail headers or the provider's subject limits.
 */
export const sanitizeSubject = (value: unknown, maxLength = 120): string => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLength);
};

const BRAND = {
  ink: '#12233f',
  gold: '#e8a33d',
  muted: '#6b7280',
};

const shell = (body: string): string => `
  <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: ${BRAND.ink};">
    ${body}
  </div>
`;

/**
 * The data each template expects. Keeping this typed means adding a new
 * `EmailTemplate` is a compile error until its data shape is declared, and
 * `renderEmailTemplate` narrows `data` per template so a missing field is
 * caught at build time rather than rendering "undefined" into an email.
 */
export type TemplateDataMap = {
  'verify-email': { verifyUrl: string };
  'otp-verify-email': { otp: string };
  'otp-sign-in': { otp: string };
  'otp-password-reset': { otp: string };
  'password-reset': { resetUrl: string };
  'password-reset-staff': { resetUrl: string };
  'booking-confirmation': {
    bookingId: string;
    vehicleName?: string;
    startDate: string;
    endDate: string;
  };
  'verification-status': { status: string; reason?: string };
  'pickup-reminder': { pickupDate: string; branchName: string };
  'return-reminder': { returnDate: string };
  'cancellation-confirmation': {
    bookingId: string;
    policyTier: string;
    refundAmountGhs?: number;
    /**
     * `PENDING` while the money is in flight, `COMPLETED` once it has
     * landed, `NOT_APPLICABLE` when there was nothing to refund. The
     * customer is told the refund is being processed, not that it has
     * landed — `execute-cancellation.ts` makes the same promise.
     */
    refundStatus?: string;
    /** How the refund reaches the customer (Paystack reversal, cash at
     * branch, invoice credit), or an empty string when there is no refund. */
    refundInstruction?: string;
  };
  'invoice-due': { invoiceId: string; amountGhs: number; dueDate?: string };
  'invoice-overdue': { invoiceId: string; amountGhs: number; dueDate?: string };
  'loyalty-tier-up': { newTier: string };
  /**
   * A staff-facing incident alert (geofence breach, theft, SOS escalation).
   * PRD §6.9 requires staff to be woken with the live location; the
   * reference is the incident id, so the email and the incident row on the
   * dashboard refer to the same thing.
   */
  'incident-alert': {
    incidentType: string;
    severity: string;
    vehicle: string;
    location: string;
    reference: string;
    headline: string;
  };
  /**
   * The customer has been recorded as a no-show and charged the late
   * cancellation fee (PRD §6.7). The contact number is in the message so
   * the customer can reach the branch immediately — a 5% fee that arrives
   * without a way to query it is how a dispute becomes a complaint.
   */
  'no-show-notice': {
    bookingId: string;
    vehicle: string;
    feeGhs: number;
    contactNumber: string;
  };
  /**
   * A staff-facing reminder that corporate accounts are due their quarterly
   * review (PRD §6.6 / TODO-CHECKLIST.md §6). Addressed to the
   * Finance/Billing Admin, NOT to the customer — the review is CIT's own
   * housekeeping, and the account is not in trouble simply because its
   * review is due.
   */
  'corporate-review-due': {
    /** How many accounts are waiting for a review. */
    dueCount: number;
    /** The companies, one per line, so the admin can act without opening a tab. */
    companyNames: string[];
    /** The date the oldest overdue account was last reviewed, if known. */
    oldestLastReviewedAt?: string;
    /** The review cadence, in days — 90, because the review is quarterly. */
    reviewIntervalDays: number;
  };
};

export type RenderedEmail = { subject: string; html: string };

/**
 * A template and its data, tied together as one discriminated union so
 * TypeScript can narrow `data` from `template`. Passing the two as separate
 * union-typed parameters loses that correlation — `data.otp` would then be
 * an error even inside the `otp-*` branch.
 */
export type TemplateRequest = {
  [K in EmailTemplate]: { template: K; data: TemplateDataMap[K] };
}[EmailTemplate];

/**
 * Render a template to its subject and HTML body.
 *
 * `appOrigin` scopes absolute URLs to the application's own origin. When it
 * is omitted (e.g. in unit tests) any http(s) URL is accepted.
 */
export const renderEmailTemplate = (
  request: TemplateRequest,
  appOrigin?: string,
): RenderedEmail => {
  const { template, data } = request;
  switch (template) {
    case 'verify-email': {
      const url = safeUrl(data.verifyUrl, appOrigin);
      return {
        subject: 'Verify your email address — CIT Car Rentals',
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Welcome to CIT Car Rentals</h2>
          <p>Please verify your email address to complete your registration and unlock vehicle bookings.</p>
          <p style="margin: 30px 0;">
            <a href="${url}" style="background-color: ${BRAND.gold}; color: ${BRAND.ink}; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Verify Email Address</a>
          </p>
          <p style="font-size: 12px; color: ${BRAND.muted};">If you did not request this, please ignore this email.</p>
        `),
      };
    }

    case 'otp-verify-email':
    case 'otp-sign-in':
    case 'otp-password-reset':
      return {
        subject: 'Your One-Time Passcode (OTP) — CIT Car Rentals',
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Authentication Code</h2>
          <p>Your one-time verification code is:</p>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: ${BRAND.gold}; margin: 20px 0;">${escapeHtml(data.otp)}</div>
          <p>This code expires in 10 minutes. Do not share this code with anyone.</p>
        `),
      };

    case 'password-reset':
    case 'password-reset-staff': {
      const url = safeUrl(data.resetUrl, appOrigin);
      return {
        subject: 'Reset your password — CIT Car Rentals',
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Password Reset Request</h2>
          <p>We received a request to reset your password. Click the button below to choose a new password:</p>
          <p style="margin: 30px 0;">
            <a href="${url}" style="background-color: ${BRAND.gold}; color: ${BRAND.ink}; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">Reset Password</a>
          </p>
          <p style="font-size: 12px; color: ${BRAND.muted};">This link expires in 15 minutes.</p>
        `),
      };
    }

    case 'booking-confirmation':
      return {
        subject: `Booking Confirmed #${sanitizeSubject(data.bookingId, 40)} — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Booking Confirmation</h2>
          <p>Your vehicle booking has been successfully confirmed!</p>
          <p><strong>Booking ID:</strong> ${escapeHtml(data.bookingId)}</p>
          <p><strong>Vehicle:</strong> ${escapeHtml(data.vehicleName ?? 'Reserved Fleet Vehicle')}</p>
          <p><strong>Pickup Date:</strong> ${escapeHtml(data.startDate)}</p>
          <p><strong>Return Date:</strong> ${escapeHtml(data.endDate)}</p>
          <p style="margin-top: 30px;">Thank you for choosing CIT Car Rentals.</p>
        `),
      };

    case 'verification-status':
      return {
        subject: 'KYC Verification Update — CIT Car Rentals',
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Driver Verification Update</h2>
          <p>Your identity verification status has been updated to: <strong>${escapeHtml(data.status)}</strong></p>
          ${data.reason ? `<p>Reason: ${escapeHtml(data.reason)}</p>` : ''}
          <p style="margin-top: 30px;">Log in to your account to view details or proceed with bookings.</p>
        `),
      };

    case 'pickup-reminder':
      return {
        subject: 'Upcoming Pickup Reminder — CIT Car Rentals',
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Pickup Reminder</h2>
          <p>This is a friendly reminder that your vehicle pickup is scheduled for <strong>${escapeHtml(data.pickupDate)}</strong> at our <strong>${escapeHtml(data.branchName)}</strong> branch.</p>
          <p>Please bring your valid driver&apos;s license and Ghana Card/ID.</p>
        `),
      };

    case 'return-reminder':
      return {
        subject: 'Vehicle Return Reminder — CIT Car Rentals',
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Return Reminder</h2>
          <p>Your vehicle return is scheduled for <strong>${escapeHtml(data.returnDate)}</strong>. We hope you enjoyed your drive!</p>
        `),
      };

    case 'cancellation-confirmation':
      return {
        subject: `Booking Cancelled #${sanitizeSubject(data.bookingId, 40)} — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Booking Cancellation</h2>
          <p>Your booking #${escapeHtml(data.bookingId)} has been successfully cancelled.</p>
          <p>Refund Policy Tier: ${escapeHtml(data.policyTier)}</p>
          <p>Refund Amount: GH₵ ${escapeHtml(data.refundAmountGhs ?? 0)}</p>
          ${data.refundStatus ? `<p>Refund Status: ${escapeHtml(data.refundStatus)}</p>` : ''}
          ${data.refundInstruction ? `<p>${escapeHtml(data.refundInstruction)}</p>` : ''}
        `),
      };

    case 'invoice-due':
    case 'invoice-overdue': {
      const overdue = template === 'invoice-overdue';
      return {
        subject: `Corporate Invoice ${overdue ? 'OVERDUE' : 'Due'} — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Corporate Billing Notice</h2>
          <p>Your corporate invoice #${escapeHtml(data.invoiceId)} for <strong>GH₵ ${escapeHtml(data.amountGhs)}</strong> is ${overdue ? 'OVERDUE' : 'due'}.</p>
          ${data.dueDate ? `<p>Due Date: <strong>${escapeHtml(data.dueDate)}</strong></p>` : ''}
          <p>Please settle this invoice to maintain your corporate credit privileges.</p>
        `),
      };
    }

    case 'loyalty-tier-up':
      return {
        subject: `Congratulations on Reaching ${sanitizeSubject(data.newTier, 40)} Tier! — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Loyalty Tier Upgrade!</h2>
          <p>Congratulations! You have been upgraded to the <strong>${escapeHtml(data.newTier)}</strong> loyalty tier.</p>
          <p>Enjoy exclusive discounts and priority support on your future bookings.</p>
        `),
      };

    case 'incident-alert':
      return {
        subject: `[${sanitizeSubject(data.severity, 12)}] ${sanitizeSubject(
          data.incidentType,
          12,
        )} — ${sanitizeSubject(data.vehicle, 60)} — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">${escapeHtml(data.headline)}</h2>
          <p><strong>Severity:</strong> ${escapeHtml(data.severity)}</p>
          <p><strong>Type:</strong> ${escapeHtml(data.incidentType)}</p>
          <p><strong>Vehicle:</strong> ${escapeHtml(data.vehicle)}</p>
          <p><strong>Location:</strong> ${escapeHtml(data.location)}</p>
          <p><strong>Reference:</strong> ${escapeHtml(data.reference)}</p>
          <p style="margin-top: 30px;">Open the Admin dashboard to acknowledge and resolve this incident.</p>
        `),
      };

    case 'no-show-notice':
      return {
        subject: `Booking #${sanitizeSubject(data.bookingId, 40)} Recorded as No-Show — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Booking Recorded as a No-Show</h2>
          <p>Your booking #${escapeHtml(data.bookingId)} for <strong>${escapeHtml(
            data.vehicle,
          )}</strong> was recorded as a no-show and the late-cancellation fee of
          <strong>GH₵ ${escapeHtml(data.feeGhs)}</strong> has been applied (PRD §6.7).</p>
          <p>If you believe this is wrong, or you have already spoken to the branch,
          call <strong>${escapeHtml(data.contactNumber)}</strong> and quote the booking id above.</p>
        `),
      };

    case 'corporate-review-due': {
      const companies = data.companyNames
        .map((name) => `<li style="margin: 4px 0;">${escapeHtml(name)}</li>`)
        .join('');
      return {
        subject: `${sanitizeSubject(
          String(data.dueCount),
          10,
        )} Corporate Account(s) Due For Review — CIT Car Rentals`,
        html: shell(`
          <h2 style="color: ${BRAND.ink};">Quarterly Corporate Account Review</h2>
          <p>
            <strong>${escapeHtml(data.dueCount)}</strong> corporate account(s) are due for
            their ${escapeHtml(data.reviewIntervalDays)}-day (quarterly) review.
          </p>
          ${
            data.oldestLastReviewedAt
              ? `<p>The oldest overdue account was last reviewed on <strong>${escapeHtml(
                  data.oldestLastReviewedAt,
                )}</strong>.</p>`
              : ''
          }
          <ul style="margin: 20px 0; padding-left: 20px;">
            ${companies}
          </ul>
          <p style="margin-top: 30px;">
            Open the Admin dashboard &rarr; Corporate Accounts to review each account and
            record the review.
          </p>
        `),
      };
    }

    default: {
      // Exhaustiveness guard: if a new template is added to `EmailTemplate`
      // without a case here, this assignment fails to compile.
      const exhaustive: never = template;
      return exhaustive;
    }
  }
};
