/**
 * Phone-number normalisation for the SMS transports.
 *
 * Ghanaian numbers arrive in this codebase in three shapes, depending on
 * where they came from:
 *
 *   - `+233201234567`  — E.164, what the KYC and customer forms produce
 *   - `0201234567`     — local 10-digit, what a branch types by hand
 *   - `233201234567`   — country code without a `+`
 *
 * Africa's Talking wants E.164 with a `+`; Arkesel wants the bare
 * `233…` digits and rejects a `+` outright. Normalising here means each
 * provider file stays about its own protocol rather than about Ghanaian
 * phone-number conventions.
 */

/**
 * Strip everything that is not a digit, except a `(0)` trunk prefix in
 * international display form. The support number is stored and displayed
 * repo-wide as `+233 (0) 30 200 0000` (see SiteSettings.supportPhone), and
 * the parenthesised 0 is display convention, not a digit — leaving it in
 * would make a valid number thirteen digits and fail the 233 check below.
 */
export const digitsOnly = (value: string): string => value.replace(/\(0\)/g, '').replace(/\D/g, '');

/**
 * Convert any accepted Ghanaian format to E.164 (`+233…`).
 *
 * Returns null when the result is not a plausible Ghanaian number — a
 * `+1 202 555 0143` is a US number that would be silently billed at
 * international rates if it were passed through.
 */
export const toE164Ghana = (value: string): string | null => {
  const digits = digitsOnly(value);
  if (!digits) return null;

  // Already country-coded: 233 + nine subscriber digits = twelve digits.
  // The Zod schema in src/types/common.ts agrees (`\+233\d{9}`), so this must
  // be twelve and not thirteen — a Ghanaian number has nine subscriber
  // digits, not ten. Accepting only a thirteen-digit form here silently
  // rejected the very format the customer form produces.
  if (digits.startsWith('233') && digits.length === 12) return `+${digits}`;

  // Local national format: 0 + 9 subscriber digits.
  if (digits.startsWith('0') && digits.length === 10) return `+233${digits.slice(1)}`;

  // Nine subscriber digits with no trunk prefix at all.
  if (digits.length === 9) return `+233${digits}`;

  return null;
};

/**
 * The bare `233…` form Arkesel's API expects.
 */
export const toGhanaDigits = (value: string): string | null => {
  const e164 = toE164Ghana(value);
  return e164 ? e164.slice(1) : null;
};
