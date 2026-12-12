import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

const approveSchema = z.object({
  creditLimitGhs: z.number().positive().optional(),
  paymentTermsDays: z.number().int().min(1).optional(),
});

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  const { id } = await params;
  const body = await request.json();
  const { creditLimitGhs, paymentTermsDays } = approveSchema.parse(body);

  const customer = await prisma.customer.findUnique({
    where: { id },
    include: { corporateProfile: true },
  });

  if (!customer || !customer.corporateProfile) {
    return NextResponse.json({ error: 'Corporate account not found' }, { status: 404 });
  }

  if (customer.corporateProfile.approvalStatus !== 'PENDING') {
    return NextResponse.json({ error: 'Account is not in PENDING status' }, { status: 400 });
  }

  const updated = await prisma.corporateProfile.update({
    where: { customerId: id },
    data: {
      approvalStatus: 'APPROVED',
      creditLimitGhs: creditLimitGhs || customer.corporateProfile.creditLimitGhs,
      paymentTermsDays: paymentTermsDays || customer.corporateProfile.paymentTermsDays,
      lastReviewedAt: new Date(),
    },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  });

  return NextResponse.json({ success: true, account: updated });
}
