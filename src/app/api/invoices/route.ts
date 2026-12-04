import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { calculateInvoiceDueDate, isInvoiceOverdue } from '@/lib/payments/invoice';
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
  await requireRole('FINANCE_ADMIN', 'ADMIN');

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
    })),
    total,
    page,
    pageSize,
  });
};

export const POST = async (request: NextRequest) => {
  await requireRole('FINANCE_ADMIN', 'ADMIN');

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

  const invoice = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const created = await tx.invoice.create({
      data: {
        corporateProfileId: profile.id,
        amountGhs: booking.totalGhs,
        dueDate,
        status: 'ISSUED',
      },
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
