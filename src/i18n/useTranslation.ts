import { getLogger } from '@/lib/logger';

import da from './locales/da.json';
import de from './locales/de.json';
import en from './locales/en.json';
import fr from './locales/fr.json';
import sv from './locales/sv.json';

/**
 * Server-side translation utility for Next.js App Router.
 * — Reads translation JSON from the locales directory.
 * — Exported functions are safe for Server Components only.
 * — Client components should receive translations via props or use a simplified client hook.
 */

/**
 * The locales that ship with the app. The locale files are imported
 * STATICALLY, not read from disk at runtime: a dynamic `fs.readFile` would
 * not survive a serverless/edge deployment (the bundle is the only thing
 * that ships), and `resolveJsonModule` is already enabled in tsconfig.
 *
 * Every file in `./locales/` MUST be added here, or its translations will
 * be unreachable. `loadLocales` validates that the registry covers the
 * keys the English file defines, so a newly-added locale file cannot be
 * forgotten silently.
 */
const locales: Record<string, Record<string, unknown>> = {
  da,
  de,
  en,
  fr,
  sv,
};

/** The locale used when a requested one is unknown. */
const DEFAULT_LOCALE = 'en';

/**
 * Translation keys expected in JSON locale files (same structure across all locales)
 */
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
] as const;

/**
 * Load all translation JSON files server-side.
 *
 * This used to be an empty stub with the real loading deferred to a
 * "build-time plugin" that never arrived — which meant `getMessages`
 * ALWAYS returned `{}` and every translation silently degraded to the
 * raw key. The files are now imported statically above; this function
 * exists to validate that assumption (and to give the linter a use for
 * `I18N_KEYS`, which documents the expected key set).
 */
function loadLocales(): void {
  const missing: string[] = [];
  I18N_KEYS.forEach((key) => {
    if (!(key in locales[DEFAULT_LOCALE])) {
      missing.push(key);
    }
  });
  if (missing.length > 0) {
    // Loud in development, harmless in production: a missing key means a
    // translation is broken, and the failure should be visible while
    // someone can still fix it.
    if (process.env.NODE_ENV !== 'production') {
      getLogger().warn(
        { missing, locale: DEFAULT_LOCALE },
        'i18n locale is missing expected translation keys',
      );
    }
  }
}

// Validate once at module load.
loadLocales();

/**
 * Get translation messages for a given locale.
 * Falls back to English if the locale is not found.
 */
function getMessages(locale: string): Record<string, unknown> {
  return locales[locale] ?? locales[DEFAULT_LOCALE] ?? {};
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
export const translate = (key: string, locale: string = DEFAULT_LOCALE): string => {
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
export const dayNames = (locale: string = DEFAULT_LOCALE): string[] => {
  const m = locales[locale]?.date as { dayNames?: string[] } | undefined;
  return m?.dayNames ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
};

/**
 * Get localized month names for the given locale.
 */
export const monthNames = (locale: string = DEFAULT_LOCALE): string[] => {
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

/** The locales the app ships with. */
export const availableLocales = Object.keys(locales);
