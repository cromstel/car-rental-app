import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireSweepAccess } from '@/lib/auth/sweep-auth';
import { isInvoiceOverdue } from '@/lib/payments/invoice';
import { notifyInvoiceOverdue } from '@/lib/notifications/events';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Corporate invoice overdue sweep — PRD §6.6, §6.15.
 *
 * `GET` lists the invoices that are past their due date but whose stored
 * `status` has not yet been flipped to `OVERDUE`. `POST` performs that
 * transition and fires the overdue reminder to the billing contact.
 *
 * **Why this is a route rather than a background timer.** There is no
 * scheduler in this stack yet (IMPLEMENT.md §16 lists notifications and a
 * quarterly review job as pending infrastructure), so there is nothing
 * that could "fire" on its own. This is therefore built as an idempotent
 * endpoint that does the right thing however often it is called: a cron
 * job, a queue worker or a Finance admin pressing a button can all drive
 * it as-is, and none of them can double-notify, because an invoice whose
 * stored status has already moved off `ISSUED` is skipped. Wiring the
 * timer is the remaining step, not rewriting the logic.
 *
 * **Why this exists at all, given that `overdue` is derived on read.**
 * `GET /api/invoices` derives an `overdue` flag from `isInvoiceOverdue`
 * on every read, so the *displayed* state of an invoice is always correct
 * without a job. But a derived flag is only ever a label: it cannot send
 * a notification, and it cannot be filtered on in the database. This
 * endpoint exists to (a) persist the `OVERDUE` status so Finance's
 * filters and reports see it, and (b) fire the reminder — the derived
 * flag alone can do neither.
 *
 * **Scope: status and notification only.** Overdue *escalation* — freezing
 * the credit limit, suspending invoice billing — is applied when an
 * invoice is marked PAID (see `app/api/invoices/[id]/route.ts`), where the
 * account's remaining invoices can be recalculated as a whole. This
 * endpoint never touches `CorporateProfile.invoiceSuspended` or
 * `creditLimitGhs`.
 */

/**
 * Every invoice still sitting at `ISSUED`, with the company it belongs to.
 *
 * The query narrows the status; `isInvoiceOverdue` decides the date. The
 * due-date comparison is deliberately NOT re-implemented here — the
 * tested module in lib/payments/invoice.ts is the single source of truth
 * for what "overdue" means, and duplicating the comparison is how the two
 * would drift apart.
 */
const loadCandidates = async () =>
  prisma.invoice.findMany({
    where: { status: 'ISSUED' },
    include: {
      corporateProfile: { select: { id: true, companyName: true, customerId: true } },
    },
    orderBy: { dueDate: 'asc' },
  });

type Candidate = Awaited<ReturnType<typeof loadCandidates>>[number];

export const GET = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/invoices/reminders',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;
  const now = new Date();

  const candidates = await loadCandidates();
  const overdue = candidates.filter((invoice) => isInvoiceOverdue(invoice, now));

  return NextResponse.json({
    invoices: overdue.map((invoice) => ({
      id: invoice.id,
      corporateProfileId: invoice.corporateProfileId,
      corporateProfile: invoice.corporateProfile,
      amountGhs: Number(invoice.amountGhs),
      dueDate: invoice.dueDate,
      status: invoice.status,
    })),
    total: overdue.length,
  });
};

export const POST = async (request: NextRequest) => {
  const denied = await requireSweepAccess(
    request,
    '/api/invoices/reminders',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;
  const now = new Date();

  const body = await request.json().catch(() => ({}));
  // An explicit list marks just those invoices (a Finance admin chasing
  // one account from the dashboard); no list sweeps everything overdue.
  const requestedIds: string[] | null = Array.isArray(body?.invoiceIds) ? body.invoiceIds : null;

  const candidates = await loadCandidates();
  const overdue = candidates.filter(
    (invoice) =>
      isInvoiceOverdue(invoice, now) && (!requestedIds || requestedIds.includes(invoice.id)),
  );

  const marked: {
    id: string;
    amountGhs: number;
    dueDate: Date;
    corporateProfile: Candidate['corporateProfile'];
  }[] = [];
  const skipped: { id: string; reason: string }[] = [];

  // Sequential on purpose: each invoice commits its own transaction and
  // then calls out to the notification providers, which rate-limit. A
  // sweep of a few dozen invoices is not worth firing them all at once.
  // Expressed as a reduce over a promise chain rather than a for-of loop
  // because the Airbnb config bans the latter.
  await overdue.reduce(
    (chain, invoice) =>
      chain.then(async () => {
        // Re-read inside the transaction and re-check both conditions: the
        // list above may be stale by the time the sweep reaches this
        // invoice, and an invoice that has since been paid must not be
        // flipped back to OVERDUE or reminded about.
        const outcome = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
          const fresh = await tx.invoice.findUnique({
            where: { id: invoice.id },
            select: { id: true, status: true, dueDate: true, amountGhs: true },
          });
          if (!fresh || fresh.status !== 'ISSUED' || !isInvoiceOverdue(fresh, new Date())) {
            return null;
          }
          const updated = await tx.invoice.update({
            where: { id: invoice.id },
            data: { status: 'OVERDUE' },
          });
          return updated;
        });

        if (!outcome) {
          skipped.push({ id: invoice.id, reason: 'No longer an unpaid overdue invoice' });
          return;
        }

        // AFTER the transaction has committed — same rule as every other
        // notification in this codebase: a provider timeout must never be
        // able to roll back a status change that has already been made.
        // `notifyInvoiceOverdue` is best-effort and swallows its own
        // failures, so a provider outage cannot fail the sweep.
        await notifyInvoiceOverdue({
          invoiceId: outcome.id,
          amountGhs: Number(outcome.amountGhs),
        });

        marked.push({
          id: outcome.id,
          amountGhs: Number(outcome.amountGhs),
          dueDate: outcome.dueDate,
          corporateProfile: invoice.corporateProfile,
        });
      }),
    Promise.resolve(),
  );

  return NextResponse.json({ markedCount: marked.length, marked, skipped });
};
