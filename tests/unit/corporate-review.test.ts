import { describe, expect, it } from 'vitest';

import { CORPORATE_REVIEW_INTERVAL_DAYS, isReviewDue } from '@/lib/payments/corporate-review';

/**
 * The quarterly corporate review cadence — PRD §6.6 / TODO-CHECKLIST.md §6.
 *
 * The cadence is the one judgement call in the checklist item: it says
 * "quarterly", so it is 90 days. These tests pin the two edges that
 * decide whether an account appears in the sweep:
 *
 *  - an account that has NEVER been reviewed is due immediately. There is
 *    no sensible reading of "reviewed quarterly" under which a new
 *    account is exempt for its first 90 days of life — and before this
 *    sweep existed, `lastReviewedAt` was written only by ad-hoc
 *    approve / reject / clear-suspension actions, so most accounts had
 *    never been reviewed at all;
 *  - an account reviewed exactly 90 days ago is NOT yet due, and one
 *    reviewed 91 days ago IS. The boundary is exclusive so that a daily
 *    sweep does not re-review an account on the same day every quarter.
 */
const NOW = new Date('2026-12-05T00:00:00.000Z');

const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

describe('isReviewDue', () => {
  it('treats an account that was never reviewed as due', () => {
    expect(isReviewDue({ lastReviewedAt: null }, NOW)).toBe(true);
  });

  it('treats an account reviewed today as not due', () => {
    expect(isReviewDue({ lastReviewedAt: NOW }, NOW)).toBe(false);
  });

  it('treats an account reviewed within the interval as not due', () => {
    expect(isReviewDue({ lastReviewedAt: daysAgo(1) }, NOW)).toBe(false);
    expect(isReviewDue({ lastReviewedAt: daysAgo(89) }, NOW)).toBe(false);
  });

  it('does not treat an account reviewed exactly on the interval boundary as due', () => {
    expect(isReviewDue({ lastReviewedAt: daysAgo(CORPORATE_REVIEW_INTERVAL_DAYS) }, NOW)).toBe(
      false,
    );
  });

  it('treats an account reviewed past the interval as due', () => {
    expect(isReviewDue({ lastReviewedAt: daysAgo(91) }, NOW)).toBe(true);
    expect(isReviewDue({ lastReviewedAt: daysAgo(365) }, NOW)).toBe(true);
  });

  it('uses a 90-day interval, because the review is quarterly', () => {
    expect(CORPORATE_REVIEW_INTERVAL_DAYS).toBe(90);
  });
});
