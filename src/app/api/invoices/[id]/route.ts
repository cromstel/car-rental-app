import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import {
  applyPaymentToStreak,
  countConsecutiveOverdue,
  escalateOverdue,
  isInvoiceOverdue,
  wasPaidOnTime,
} from '@/lib/payments/invoice';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Record an invoice payment, or clear a suspension — PRD §6.6.
 *
 * Marking an invoice PAID is where three separate account-level rules fire
 * at once, all of them decided by the unit-tested logic in
 * lib/payments/invoice.ts rather than inline here:
 *
 *  - the on-time payment streak (+1, or reset to 0 if late),
 *  - the credit-review flag at a streak of 3 — a FLAG, never an automatic
 *    limit increase (IMPLEMENT.md §11 keeps that manual),
 *  - overdue escalation, recalculated from the account's remaining
 *    invoices so paying one invoice can lift a freeze caused by it.
 *
 * Suspension is NOT lifted automatically by payment. PRD §6.6 says a
 * Finance/Billing Admin clears it, so that is an explicit `clearSuspension`
 * action — paying up should not silently skip the human review CIT asked
 * for.
 */
const updateInvoiceSchema = z
  .object({
    markPaid: z.boolean().optional(),
    clearSuspension: z.boolean().optional(),
  })
  .refine((data) => data.markPaid || data.clearSuspension, {
    message: 'Specify markPaid or clearSuspension',
  });

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = updateInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { corporateProfile: true },
  });
  if (!invoice) {
    return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
  }
  const profile = invoice.corporateProfile;

  if (parsed.data.clearSuspension) {
    const cleared = await prisma.corporateProfile.update({
      where: { id: profile.id },
      data: { invoiceSuspended: false, lastReviewedAt: new Date() },
    });
    return NextResponse.json({ corporateProfile: cleared, suspensionCleared: true });
  }

  if (invoice.status === 'PAID') {
    return NextResponse.json({ invoice, alreadyPaid: true });
  }

  const paidAt = new Date();
  const paidOnTime = wasPaidOnTime(invoice.dueDate, paidAt);
  const streak = applyPaymentToStreak(profile.onTimePaymentStreak, paidOnTime);

  const result = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const updatedInvoice = await tx.invoice.update({
      where: { id },
      data: { status: 'PAID' },
    });

    // Recalculate escalation from what's LEFT outstanding, so settling the
    // invoice that caused a freeze actually lifts it.
    const remaining = await tx.invoice.findMany({
      where: { corporateProfileId: profile.id, status: { not: 'PAID' } },
      orderBy: { createdAt: 'desc' },
      select: { status: true, dueDate: true },
    });
    const overdueCount = remaining.filter((row) => isInvoiceOverdue(row, paidAt)).length;
    const escalation = escalateOverdue(overdueCount, countConsecutiveOverdue(remaining, paidAt));

    const updatedProfile = await tx.corporateProfile.update({
      where: { id: profile.id },
      data: {
        onTimePaymentStreak: streak.onTimePaymentStreak,
        // Only ever set suspension ON here; clearing is the explicit admin
        // action above.
        ...(escalation.invoiceSuspended ? { invoiceSuspended: true } : {}),
      },
    });

    // Mark the matching booking payment settled too, so a corporate booking
    // isn't left looking unpaid forever.
    await tx.payment.updateMany({
      where: { method: 'INVOICE', status: 'PENDING', booking: { customerId: profile.customerId } },
      data: { status: 'PAID' },
    });

    return { updatedInvoice, updatedProfile, escalation };
  });

  return NextResponse.json({
    invoice: result.updatedInvoice,
    paidOnTime,
    onTimePaymentStreak: streak.onTimePaymentStreak,
    // Surfaced so the admin UI can prompt a review rather than the flag
    // sitting invisibly in a column.
    flaggedForCreditReview: streak.flaggedForCreditReview,
    creditLimitFrozen: result.escalation.creditLimitFrozen,
    invoiceSuspended: result.updatedProfile.invoiceSuspended,
    escalationReason: result.escalation.reason,
  });
};
