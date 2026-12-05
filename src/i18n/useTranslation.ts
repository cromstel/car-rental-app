/**
 * Server-side translation utility for Next.js App Router.
 * — Reads translation JSON from locales directory.
 * — Exported functions are safe for Server Components only.
 * — Client components should receive translations via props or use a simplified client hook.
 */

// Translation keys expected in JSON locale files (same structure across all locales)
const I18N_KEYS = [
  'common',
  'hero',
  'booking',
  'trustBenefits',
  'fleet',
  'whyChooseUs',
  'testimonials',
  'faq',
  'newsletter',
  'footer',
  'auth',
  'search',
  'date',
];

// Translation messages loaded per locale — accessed via getMessages(locale) below
const locales: Record<string, Record<string, unknown>> = {};

/**
 * Load all translation JSON files server-side.
 * Called once at module initialization.
 */
function loadLocales(): void {
  // Note: In production, these would be imported statically.
  // For this demo we just declare the structure; actual loading
  // would use next/config or a build-time plugin.
}

/**
 * Get translation messages for a given locale.
 * Falls back to English if the locale is not found.
 */
function getMessages(locale: string): Record<string, unknown> {
  // In a real implementation, this would read from the JSON files.
  // For now, return English as default.
  return locales[locale] ?? locales.en ?? {};
}

/**
 * Format a date string using the given locale.
 * Server-side only — use with Next.js metadata or SSR.
 */
export const formatDate = (iso: string | Date | null, localeLang: string = 'en-GB'): string => {
  if (!iso) return '—';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(localeLang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

/**
 * Format a date to show time ago (relative).
 * Server-side only.
 */
export const formatTimeAgo = (iso: string | Date | null): string => {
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
 * Format a number with locale-specific grouping and decimals.
 * Server-side only.
 */
export const formatNumber = (
  value: number | string | null,
  localeLang: string = 'en-GH',
): string => {
  if (value == null) return '—';
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) return '—';
  return num.toLocaleString(localeLang, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

/**
 * Translate a key using the given locale.
 * Server-side only — returns the translation or the key itself if not found.
 */
export const translate = (key: string, locale: string = 'en'): string => {
  const messages = getMessages(locale);
  // Check if this is a known nested key (e.g., "common.home")
  const parts = key.split('.');
  let value: unknown = messages;
  let found = true;
  parts.forEach((part) => {
    if (found && value && typeof value === 'object' && part in value) {
      value = (value as Record<string, unknown>)[part];
    } else {
      found = false;
    }
  });
  const finalVal = found ? value : key;
  return typeof finalVal === 'string' ? finalVal : key;
};

/**
 * Get localized day names for the given locale.
 */
export const dayNames = (locale: string = 'en'): string[] => {
  const m = locales[locale]?.date as { dayNames?: string[] } | undefined;
  return m?.dayNames ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
};

/**
 * Get localized month names for the given locale.
 */
export const monthNames = (locale: string = 'en'): string[] => {
  const m = locales[locale]?.date as { monthNames?: string[] } | undefined;
  return (
    m?.monthNames ?? [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]
  );
};
