/**
 * Ghanaian public holidays — Public Holidays Act, 2001 (Act 601) as
 * amended. Needed by two separate rules in this system:
 *
 *   1. PRD §6.4 — holiday pricing multipliers on rental days.
 *   2. PRD §6.6 — corporate invoice terms are "5 **working** days", which
 *      TODO-CHECKLIST.md §6 explicitly calls out must exclude Saturdays,
 *      Sundays, and Ghanaian public holidays, not be a flat +5 calendar
 *      days.
 *
 * Deliberately pure / framework-free (no Prisma, no date library) so it's
 * unit-testable per IMPLEMENT.md §8 — see tests/unit/ghana-holidays.test.ts.
 *
 * TIMEZONE: Ghana observes GMT (UTC+0) year-round with no daylight saving,
 * so this module works entirely in UTC and treats a "date" as a UTC
 * calendar day. That is not a simplification that will bite later the way
 * it would in a multi-timezone system — it is the actual local time.
 * Callers passing a `Date` built from a local-timezone string in some
 * other zone should normalize first.
 */

export type GhanaHoliday = {
  /** UTC calendar date, `YYYY-MM-DD`. */
  date: string;
  name: string;
  /**
   * `lunar` holidays (Eid al-Fitr, Eid al-Adha) cannot be computed from a
   * calendar rule — they follow the Islamic lunar calendar and are
   * confirmed annually by the Government of Ghana. They come from
   * `DECLARED_LUNAR_HOLIDAYS` below and must be maintained; see
   * `hasLunarHolidayData`.
   */
  kind: 'fixed' | 'computed' | 'lunar';
};

/** Format a UTC calendar day as `YYYY-MM-DD`. */
export const toUtcDateKey = (date: Date): string => date.toISOString().slice(0, 10);

const utcDate = (year: number, month1Indexed: number, day: number): Date =>
  new Date(Date.UTC(year, month1Indexed - 1, day));

/**
 * Easter Sunday (Gregorian) — Meeus/Jones/Butcher algorithm. Good Friday
 * and Easter Monday are derived from it, and both are statutory holidays
 * in Ghana.
 */
export const easterSunday = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utcDate(year, month, day);
};

const addDays = (date: Date, days: number): Date =>
  new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

/** Farmers' Day — the first Friday of December (Act 601). */
export const farmersDay = (year: number): Date => {
  const dec1 = utcDate(year, 12, 1);
  // getUTCDay(): 0 = Sunday … 5 = Friday
  const offsetToFriday = (5 - dec1.getUTCDay() + 7) % 7;
  return addDays(dec1, offsetToFriday);
};

/**
 * Eid al-Fitr and Eid al-Adha dates, as declared by the Government of
 * Ghana. These follow the Islamic lunar calendar and depend on moon
 * sighting, so they CANNOT be computed — they must be added here each year
 * once gazetted.
 *
 * MAINTENANCE: a year missing from this map still returns its other 11
 * holidays; the two Eid days are simply absent, which would silently
 * under-count holidays. `hasLunarHolidayData(year)` exists so callers
 * (and an admin-facing check) can detect and surface that rather than
 * quietly getting it wrong. Dates below are the observed public holidays
 * and should be re-confirmed against the official gazette before a year
 * begins.
 */
export const DECLARED_LUNAR_HOLIDAYS: Record<number, { date: string; name: string }[]> = {
  2026: [
    { date: '2026-03-20', name: 'Eid al-Fitr' },
    { date: '2026-05-27', name: 'Eid al-Adha' },
  ],
  2027: [
    { date: '2027-03-09', name: 'Eid al-Fitr' },
    { date: '2027-05-16', name: 'Eid al-Adha' },
  ],
};

/** Whether the lunar (Eid) holiday dates have been declared for a year —
 * if false, that year's holiday list is knowingly incomplete. */
export const hasLunarHolidayData = (year: number): boolean =>
  Object.prototype.hasOwnProperty.call(DECLARED_LUNAR_HOLIDAYS, year);

/** Every Ghanaian public holiday in a given year, sorted by date. */
export const getGhanaHolidays = (year: number): GhanaHoliday[] => {
  const easter = easterSunday(year);

  const holidays: GhanaHoliday[] = [
    { date: toUtcDateKey(utcDate(year, 1, 1)), name: "New Year's Day", kind: 'fixed' },
    { date: toUtcDateKey(utcDate(year, 1, 7)), name: 'Constitution Day', kind: 'fixed' },
    { date: toUtcDateKey(utcDate(year, 3, 6)), name: 'Independence Day', kind: 'fixed' },
    { date: toUtcDateKey(addDays(easter, -2)), name: 'Good Friday', kind: 'computed' },
    { date: toUtcDateKey(addDays(easter, 1)), name: 'Easter Monday', kind: 'computed' },
    { date: toUtcDateKey(utcDate(year, 5, 1)), name: 'May Day', kind: 'fixed' },
    { date: toUtcDateKey(utcDate(year, 8, 4)), name: 'Founders’ Day', kind: 'fixed' },
    {
      date: toUtcDateKey(utcDate(year, 9, 21)),
      name: 'Kwame Nkrumah Memorial Day',
      kind: 'fixed',
    },
    { date: toUtcDateKey(farmersDay(year)), name: "Farmers' Day", kind: 'computed' },
    { date: toUtcDateKey(utcDate(year, 12, 25)), name: 'Christmas Day', kind: 'fixed' },
    { date: toUtcDateKey(utcDate(year, 12, 26)), name: 'Boxing Day', kind: 'fixed' },
    ...(DECLARED_LUNAR_HOLIDAYS[year] ?? []).map((holiday): GhanaHoliday => ({
      ...holiday,
      kind: 'lunar',
    })),
  ];

  return holidays.sort((a, b) => a.date.localeCompare(b.date));
};

/** True if the given UTC calendar day is a Ghanaian public holiday. */
export const isGhanaPublicHoliday = (date: Date): boolean => {
  const key = toUtcDateKey(date);
  return getGhanaHolidays(date.getUTCFullYear()).some((holiday) => holiday.date === key);
};

/** True for Saturday or Sunday (UTC). */
export const isWeekend = (date: Date): boolean => {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
};

/**
 * A working day for invoice-terms purposes (PRD §6.6): not a weekend, not
 * a public holiday.
 */
export const isWorkingDay = (date: Date): boolean =>
  !isWeekend(date) && !isGhanaPublicHoliday(date);

/**
 * Add N working days to a date — used for corporate invoice due dates
 * ("5 working days from invoice date", PRD §6.6). The start date itself is
 * never counted; counting begins with the next day.
 */
export const addWorkingDays = (from: Date, workingDays: number): Date => {
  if (!Number.isInteger(workingDays) || workingDays < 0) {
    throw new Error('workingDays must be a non-negative integer');
  }
  let cursor = from;
  let remaining = workingDays;
  while (remaining > 0) {
    cursor = addDays(cursor, 1);
    if (isWorkingDay(cursor)) remaining -= 1;
  }
  return cursor;
};
