import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { isInvoiceOverdue } from '@/lib/payments/invoice';
import { paginationQuerySchema } from '@/types/common';

/**
 * The signed-in customer's own invoices — PRD §6.6.
 * Scoped to the customer's corporate profile (if any) or direct invoices.
 */
export const GET = async (request: NextRequest) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json(
      { code: 'SESSION_INVALID', message: 'You need to sign in.', statusCode: 401 },
      { status: 401 },
    );
  }

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  // Find invoices linked to this customer's corporate profile
  const corporateProfile = await prisma.corporateProfile.findUnique({
    where: { customerId: customerSession.id },
    select: { id: true },
  });

  if (!corporateProfile) {
    // No corporate profile = no invoices
    return NextResponse.json({
      invoices: [],
      total: 0,
      page,
      pageSize,
    });
  }

  const where = { corporateProfileId: corporateProfile.id };

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        corporateProfile: {
          select: { id: true, companyName: true, tin: true, invoiceSuspended: true },
        },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  const now = new Date();
  return NextResponse.json({
    invoices: invoices.map((invoice) => ({
      ...invoice,
      overdue: isInvoiceOverdue(invoice, now),
    })),
    total,
    page,
    pageSize,
  });
};
