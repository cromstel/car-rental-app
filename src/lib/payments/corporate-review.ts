/**
 * Quarterly corporate account review — PRD §6.6 / TODO-CHECKLIST.md §6.
 *
 * Pure / framework-free (no Prisma import), the same split the project
 * already uses for every other booking and billing rule:
 *   - `lib/payments/invoice.ts` (pure rules) vs
 *     `lib/booking/execute-cancellation.ts` (database shell)
 *
 * The route (`app/api/corporate-accounts/review/route.ts`) narrows the
 * query; this module decides. Keeping the decision here is what stops the
 * `where` clause and the rule from drifting apart, and it is what makes
 * the cadence unit-testable without a database.
 */

/**
 * The review cadence, in days.
 *
 * The checklist says "quarterly"; a quarter is taken as 90 days, so an
 * account is due when `lastReviewedAt` is null (never reviewed — the
 * column was previously written only by ad-hoc approve / reject /
 * clear-suspension actions) or was last reviewed more than 90 days ago.
 *
 * Declared as a named constant so changing the cadence is a one-line
 * change rather than a magic number buried in a query.
 */
export const CORPORATE_REVIEW_INTERVAL_DAYS = 90;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Is a corporate account due for its quarterly review?
 *
 * An account that has never been reviewed is due immediately — there is no
 * sensible reading of "reviewed quarterly" under which a new account is
 * exempt for its first 90 days of life.
 */
export const isReviewDue = (
  profile: { lastReviewedAt: Date | null },
  now: Date = new Date(),
): boolean => {
  if (!profile.lastReviewedAt) return true;
  return (
    now.getTime() - profile.lastReviewedAt.getTime() > CORPORATE_REVIEW_INTERVAL_DAYS * MS_PER_DAY
  );
};
