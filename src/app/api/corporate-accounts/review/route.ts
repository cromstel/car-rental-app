import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireSweepAccess } from '@/lib/auth/sweep-auth';
import { notifyCorporateReviewDue } from '@/lib/notifications/events';
import { CORPORATE_REVIEW_INTERVAL_DAYS, isReviewDue } from '@/lib/payments/corporate-review';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Quarterly corporate account review — PRD §6.6 / TODO-CHECKLIST.md §6:
 * "Quarterly review job/reminder for Finance/Billing Admin to review all
 * corporate accounts; updates `lastReviewedAt`".
 *
 * `CorporateProfile.lastReviewedAt` was previously written only by the
 * approve / reject / clear-suspension routes — i.e. only when an admin
 * happened to touch the account for another reason. Nothing ever marked an
 * account reviewed on a cadence, so a healthy account could sit unreviewed
 * forever. This route closes that gap.
 *
 * `GET` lists the accounts due for review. `POST` stamps
 * `lastReviewedAt` on the ids given (or on every due account when no list
 * is given) and, when any were due, notifies the Finance/Billing Admin.
 *
 * **Why this is a route rather than a background timer.** Same reason as
 * the other sweeps (see app/api/invoices/reminders/route.ts): there is no
 * in-process scheduler in this stack, so the sweep is built as an
 * idempotent endpoint that does the right thing however often it is
 * called — the scheduled job (see .github/workflows/sweeps.yml) or a
 * Finance admin pressing a button can both drive it. Idempotency comes
 * from the "due" condition itself: once `lastReviewedAt` is stamped, the
 * account no longer matches the query, so a second run finds nothing.
 *
 * **Who may call it.** FINANCE_ADMIN / ADMIN (a human, via the staff
 * session) — or the scheduled job, via the CRON_SECRET bearer credential
 * on this allowlisted route (see lib/auth/sweep-auth.ts).
 */

/**
 * Every corporate account with its review state.
 *
 * The query loads all profiles (corporate accounts are a small, bounded
 * set — one per corporate customer) and `isReviewDue` decides; keeping the
 * date arithmetic in the tested helper rather than in the `where` clause
 * is what stops the two drifting apart, same discipline as the other
 * sweeps.
 */
const loadProfiles = async () =>
  prisma.corporateProfile.findMany({
    include: {
      customer: { select: { id: true, fullName: true, email: true } },
    },
    orderBy: { lastReviewedAt: 'asc' },
  });

type Profile = Awaited<ReturnType<typeof loadProfiles>>[number];

const reviewBodySchema = z.object({
  // The ids to stamp. CorporateProfile.id — not the customer id — because
  // that is the row being updated. An explicit list marks just those
  // accounts (a Finance admin reviewing one account from the dashboard);
  // no list sweeps every due account.
  profileIds: z.array(z.string().min(1)).max(500).optional(),
});

export const GET = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/corporate-accounts/review',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;

  const now = new Date();
  const profiles = await loadProfiles();
  const due = profiles.filter((profile) => isReviewDue(profile, now));

  return NextResponse.json({
    reviewIntervalDays: CORPORATE_REVIEW_INTERVAL_DAYS,
    accounts: due.map((profile) => ({
      id: profile.id,
      customerId: profile.customerId,
      companyName: profile.companyName,
      approvalStatus: profile.approvalStatus,
      creditLimitGhs: Number(profile.creditLimitGhs),
      invoiceSuspended: profile.invoiceSuspended,
      lastReviewedAt: profile.lastReviewedAt,
      customer: profile.customer,
    })),
    total: due.length,
  });
};

export const POST = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/corporate-accounts/review',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;

  const now = new Date();
  const body = await request.json().catch(() => ({}));
  const parsed = reviewBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const requestedIds: string[] | null = parsed.data.profileIds ?? null;

  const profiles = await loadProfiles();
  const due = profiles.filter(
    (profile) => isReviewDue(profile, now) && (!requestedIds || requestedIds.includes(profile.id)),
  );

  const reviewed: {
    id: string;
    customerId: string;
    companyName: string;
    lastReviewedAt: Date | null;
    customer: Profile['customer'];
  }[] = [];
  const skipped: { id: string; reason: string }[] = [];

  // Sequential on purpose, as in the other sweeps: each account commits
  // its own transaction. Expressed as a reduce over a promise chain rather
  // than a for-of loop because the Airbnb config bans the latter.
  await due.reduce(
    (chain, profile) =>
      chain.then(async () => {
        // Re-read inside the transaction and re-check the "due" condition:
        // the list above may be stale by the time the sweep reaches this
        // account, and an account reviewed by a concurrent run must not be
        // stamped again (that would reset the 90-day clock early).
        const outcome = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
          const fresh = await tx.corporateProfile.findUnique({
            where: { id: profile.id },
            select: { id: true, lastReviewedAt: true },
          });
          if (!fresh || !isReviewDue(fresh, new Date())) return null;
          return tx.corporateProfile.update({
            where: { id: profile.id },
            data: { lastReviewedAt: new Date() },
            include: { customer: { select: { id: true, fullName: true, email: true } } },
          });
        });

        if (!outcome) {
          skipped.push({ id: profile.id, reason: 'No longer due for review' });
          return;
        }

        reviewed.push({
          id: outcome.id,
          customerId: outcome.customerId,
          companyName: outcome.companyName,
          lastReviewedAt: outcome.lastReviewedAt,
          customer: outcome.customer,
        });
      }),
    Promise.resolve(),
  );

  // AFTER the transactions have committed — same rule as every other
  // notification in this codebase: a provider timeout must never be able
  // to roll back a review stamp that has already been made.
  // `notifyCorporateReviewDue` is best-effort and swallows its own
  // failures, so a provider outage cannot fail the sweep. The reminder
  // goes out only when something was actually due — a POST with an empty
  // (or fully stale) candidate list is a no-op and must stay silent.
  if (due.length > 0) {
    await notifyCorporateReviewDue({
      dueCount: due.length,
      companyNames: due.map((profile) => profile.companyName),
      oldestLastReviewedAt: due.reduce<Date | null>(
        (oldest, profile) =>
          profile.lastReviewedAt && (!oldest || profile.lastReviewedAt < oldest)
            ? profile.lastReviewedAt
            : oldest,
        null,
      ),
      reviewIntervalDays: CORPORATE_REVIEW_INTERVAL_DAYS,
    });
  }

  return NextResponse.json({
    reviewedCount: reviewed.length,
    reviewed,
    skipped,
  });
};
