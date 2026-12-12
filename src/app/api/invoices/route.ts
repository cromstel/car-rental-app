import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { calculateInvoiceDueDate, isInvoiceOverdue } from '@/lib/payments/invoice';
import {
  buildInvoiceLines,
  invoiceLinesTotalDifference,
  legacyInvoiceLines,
} from '@/lib/payments/invoice-lines';
import { getLogger } from '@/lib/logger';
import { notifyBookingConfirmed, notifyInvoiceIssued } from '@/lib/notifications/events';
import { paginationQuerySchema } from '@/types/common';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Corporate invoices — PRD §6.6. Issuing an invoice is a Finance/Billing
 * Admin action against an APPROVED corporate account; it is never something
 * a customer can trigger for themselves.
 *
 * The due date comes from `calculateInvoiceDueDate`, which counts **working
 * days** — weekends and Ghanaian public holidays excluded — rather than
 * adding 5 calendar days (PRD §6.6, and the reason lib/holidays exists).
 */
const issueInvoiceSchema = z.object({
  bookingId: z.string().min(1),
});

export const GET = async (request: NextRequest) => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const statusFilter = request.nextUrl.searchParams.get('status') ?? undefined;
  const where = statusFilter ? { status: statusFilter } : {};

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        corporateProfile: { select: { id: true, companyName: true, invoiceSuspended: true } },
        // The itemised breakdown behind each total — TODO-CHECKLIST.md §4.
        lineItems: { orderBy: { position: 'asc' } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  const now = new Date();
  return NextResponse.json({
    // `overdue` is derived on read rather than stored, so an invoice becomes
    // overdue by the passage of time alone — no nightly job required for the
    // status to be correct when someone looks at it. The stored `status`
    // still moves to OVERDUE via the reminder job (not built yet, §14).
    invoices: invoices.map((invoice) => ({
      ...invoice,
      overdue: isInvoiceOverdue(invoice, now),
      // An invoice issued before line-item storage existed has no stored
      // breakdown, and its historical lines are NOT fabricated: it renders
      // as a single aggregate line equal to its total.
      lineItems:
        invoice.lineItems.length > 0
          ? invoice.lineItems
          : legacyInvoiceLines(Number(invoice.amountGhs)),
    })),
    total,
    page,
    pageSize,
  });
};

export const POST = async (request: NextRequest) => {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const logger = getLogger();

  const body = await request.json();
  const parsed = issueInvoiceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const booking = await prisma.booking.findUnique({
    where: { id: parsed.data.bookingId },
    include: { customer: { include: { corporateProfile: true } } },
  });
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const profile = booking.customer.corporateProfile;
  if (booking.customer.accountType !== 'CORPORATE' || !profile) {
    return NextResponse.json(
      { error: 'Only corporate accounts can be invoiced (PRD §6.6).' },
      { status: 400 },
    );
  }
  if (profile.approvalStatus !== 'APPROVED') {
    return NextResponse.json(
      { error: 'This corporate account has not been approved for invoice billing.' },
      { status: 403 },
    );
  }
  if (profile.invoiceSuspended) {
    return NextResponse.json(
      {
        error:
          'Invoice billing is suspended for this account after consecutive overdue invoices. Clear the suspension first.',
      },
      { status: 403 },
    );
  }

  const issuedAt = new Date();
  const dueDate = calculateInvoiceDueDate(issuedAt, profile.paymentTermsDays);

  // The invoice's line items are derived from the BOOKING's stored price
  // components, never from the request body — the request only names the
  // booking; the amounts are what the booking was priced at (the repo's
  // existing rule for every money path). Tax lines come from the rules
  // active NOW, but only for levies the booking was actually charged — a
  // rule switched on after the booking was priced does not retroactively
  // change what the customer owes.
  const activeTaxRules = await prisma.taxRule.findMany({ where: { active: true } });
  const lines = buildInvoiceLines(
    {
      baseAmountGhs: Number(booking.baseAmountGhs),
      discountGhs: Number(booking.discountGhs),
      depositGhs: Number(booking.depositGhs),
      oneWayFeeGhs: Number(booking.oneWayFeeGhs),
      vatGhs: Number(booking.vatGhs),
      nhilGhs: Number(booking.nhilGhs),
      getfundGhs: Number(booking.getfundGhs),
      totalGhs: Number(booking.totalGhs),
    },
    activeTaxRules.map((rule) => ({ name: rule.name, ratePct: Number(rule.ratePct) })),
  );

  // Invariant: the chargeable lines must add up to the invoice total to
  // the cent. If they don't, the invoice is not issued — an invoice whose
  // visible lines don't sum to its visible total is wrong on its face.
  const totalDifference = invoiceLinesTotalDifference(lines, Number(booking.totalGhs));
  if (totalDifference !== 0) {
    logger.error(
      {
        bookingId: booking.id,
        invoiceTotalGhs: Number(booking.totalGhs),
        linesTotalGhs: totalDifference + Number(booking.totalGhs),
        differenceGhs: totalDifference,
        lineCount: lines.length,
      },
      'Refusing to issue invoice: line items do not sum to the booking total',
    );
    return NextResponse.json(
      {
        error:
          'The invoice line items do not add up to the booking total — the invoice was not issued. Contact IT/Engineering.',
      },
      { status: 500 },
    );
  }

  const invoice = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const created = await tx.invoice.create({
      data: {
        corporateProfileId: profile.id,
        amountGhs: booking.totalGhs,
        dueDate,
        status: 'ISSUED',
        lineItems: {
          create: lines.map((line) => ({
            description: line.description,
            lineType: line.lineType,
            quantity: line.quantity,
            unitAmountGhs: line.unitAmountGhs,
            amountGhs: line.amountGhs,
            countsTowardsTotal: line.countsTowardsTotal,
            position: line.position,
          })),
        },
      },
      include: { lineItems: { orderBy: { position: 'asc' } } },
    });
    // An invoiced booking is confirmed — the company has accepted the
    // liability; payment follows on terms rather than up front.
    await tx.booking.update({ where: { id: booking.id }, data: { status: 'CONFIRMED' } });
    await tx.payment.create({
      data: {
        bookingId: booking.id,
        method: 'INVOICE',
        amountGhs: booking.totalGhs,
        status: 'PENDING',
      },
    });
    return created;
  });

  // Both notifications go out after the transaction commits. The customer
  // hears about the booking and the invoice separately because they are
  // separate facts: the booking is confirmed on the company's credit, the
  // invoice is what the company now owes and when.
  await notifyBookingConfirmed(booking.id);
  await notifyInvoiceIssued({
    invoiceId: invoice.id,
    amountGhs: Number(invoice.amountGhs),
    dueDate,
  });

  return NextResponse.json({ invoice, dueDate }, { status: 201 });
};
