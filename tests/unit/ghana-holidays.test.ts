import { describe, expect, it } from 'vitest';
import {
  addWorkingDays,
  easterSunday,
  farmersDay,
  getGhanaHolidays,
  hasLunarHolidayData,
  isGhanaPublicHoliday,
  isWorkingDay,
  toUtcDateKey,
} from '@/lib/holidays/ghana';

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('easterSunday', () => {
  // Checked against the real Gregorian calendar — these are the actual
  // Easter Sundays, not values copied out of the implementation.
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
  ])('computes Easter %i as %s', (year, expected) => {
    expect(toUtcDateKey(easterSunday(year))).toBe(expected);
  });
});

describe('farmersDay', () => {
  it('is the first Friday of December (Act 601)', () => {
    expect(toUtcDateKey(farmersDay(2026))).toBe('2026-12-04');
    expect(toUtcDateKey(farmersDay(2027))).toBe('2027-12-03');
  });
});

describe('getGhanaHolidays', () => {
  it('includes the fixed statutory holidays', () => {
    const dates = getGhanaHolidays(2026).map((holiday) => holiday.date);
    expect(dates).toEqual(
      expect.arrayContaining([
        '2026-01-01', // New Year's Day
        '2026-01-07', // Constitution Day
        '2026-03-06', // Independence Day
        '2026-05-01', // May Day
        '2026-08-04', // Founders' Day
        '2026-09-21', // Kwame Nkrumah Memorial Day
        '2026-12-25', // Christmas Day
        '2026-12-26', // Boxing Day
      ]),
    );
  });

  it('derives Good Friday and Easter Monday from Easter Sunday', () => {
    const holidays = getGhanaHolidays(2026);
    expect(holidays.find((h) => h.name === 'Good Friday')?.date).toBe('2026-04-03');
    expect(holidays.find((h) => h.name === 'Easter Monday')?.date).toBe('2026-04-06');
  });

  it('returns holidays sorted by date', () => {
    const dates = getGhanaHolidays(2026).map((h) => h.date);
    expect(dates).toEqual([...dates].sort((a, b) => a.localeCompare(b)));
  });

  it('omits the lunar Eid holidays for a year with no declared data, and says so', () => {
    // The point of this test is that an undeclared year degrades honestly:
    // the other holidays still work, and hasLunarHolidayData() reports the
    // gap rather than the list quietly being two days short.
    expect(hasLunarHolidayData(2026)).toBe(true);
    expect(hasLunarHolidayData(2099)).toBe(false);
    expect(getGhanaHolidays(2099).some((h) => h.kind === 'lunar')).toBe(false);
    expect(getGhanaHolidays(2099).length).toBeGreaterThan(0);
  });
});

describe('isGhanaPublicHoliday', () => {
  it('recognises Independence Day but not the day after', () => {
    expect(isGhanaPublicHoliday(utc('2026-03-06'))).toBe(true);
    expect(isGhanaPublicHoliday(utc('2026-03-07'))).toBe(false);
  });
});

describe('isWorkingDay', () => {
  it('excludes weekends and public holidays', () => {
    expect(isWorkingDay(utc('2026-09-07'))).toBe(true); // Monday
    expect(isWorkingDay(utc('2026-09-12'))).toBe(false); // Saturday
    expect(isWorkingDay(utc('2026-12-25'))).toBe(false); // Christmas, a Friday
  });
});

describe('addWorkingDays', () => {
  // PRD §6.6 — corporate invoices are due 5 WORKING days out, which
  // TODO-CHECKLIST.md §6 says must not be a flat +5 calendar days.
  it('skips the weekend when counting 5 working days', () => {
    // Mon 7 Sep → Tue/Wed/Thu/Fri (4), skip Sat+Sun, Mon 14 Sep is the 5th.
    expect(toUtcDateKey(addWorkingDays(utc('2026-09-07'), 5))).toBe('2026-09-14');
  });

  it('skips public holidays as well as weekends', () => {
    // Wed 23 Dec 2026 → Thu 24 (1); Fri 25 is Christmas, Sat 26 is Boxing
    // Day, Sun 27 weekend; Mon 28 (2), Tue 29 (3), Wed 30 (4), Thu 31 (5).
    expect(toUtcDateKey(addWorkingDays(utc('2026-12-23'), 5))).toBe('2026-12-31');
  });

  it('never counts the start date itself', () => {
    expect(toUtcDateKey(addWorkingDays(utc('2026-09-07'), 1))).toBe('2026-09-08');
    expect(toUtcDateKey(addWorkingDays(utc('2026-09-07'), 0))).toBe('2026-09-07');
  });

  it('rejects a negative or fractional day count', () => {
    expect(() => addWorkingDays(utc('2026-09-07'), -1)).toThrow();
    expect(() => addWorkingDays(utc('2026-09-07'), 1.5)).toThrow();
  });
});
