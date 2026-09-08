/**
 * Display formatting for values that reach this app in two different
 * representations of the same thing.
 *
 * Money is the sharp edge. Prisma `Decimal` columns serialize through
 * `JSON.stringify` as scale-padded STRINGS — `booking.totalGhs` arrives as
 * `"1234.5600"` — while every field on a `RentalQuote` is a real JavaScript
 * number computed in TypeScript, so the same price is `1234.56` one screen
 * later. Rendering either one directly gives you `GH₵ 1234.5600` on the
 * booking screen and `GH₵ 1234.56` on the quote that produced it.
 */

/** Ghana cedi. Accepts both the Decimal-string and the computed-number form. */
export const ghs = (value: string | number | null | undefined): string => {
  const amount = typeof value === 'string' ? Number(value) : (value ?? 0);
  if (!Number.isFinite(amount)) return 'GH₵ —';
  return `GH₵ ${amount.toLocaleString('en-GH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

/** "12 Sep 2026" — dates from the API are always ISO strings. */
export const shortDate = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** "12 Sep, 14:30" — for timestamps where the time of day matters. */
export const dateTime = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

/** Relative age of a GPS fix — "just now", "3 min ago", "2 h ago". */
export const timeAgo = (iso: string | null | undefined): string => {
  if (!iso) return 'unknown';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'unknown';
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
};

/**
 * Date-only ISO (`YYYY-MM-DD`) in the DEVICE's calendar day, not UTC.
 *
 * `toISOString()` would be wrong here: it converts to UTC first, so a
 * customer in Accra picking a date late in the evening can send the
 * following day (or, west of UTC, the previous one). The booking dates the
 * search form sends must be the day the customer actually tapped.
 */
export const isoDate = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** "PENDING" -> "Pending", "OUT_OF_SERVICE" -> "Out of service". */
export const humanizeStatus = (status: string): string => {
  const lower = status.toLowerCase().replace(/_/g, ' ');
  return lower.charAt(0).toUpperCase() + lower.slice(1);
};
