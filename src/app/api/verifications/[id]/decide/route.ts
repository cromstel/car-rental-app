import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { notifyVerificationStatus } from '@/lib/notifications/events';

/**
 * Staff decision on a pending verification — PRD §6.1. Writes a
 * VerificationRecord (provider "STAFF", distinct from an automated
 * SMILE_ID result) alongside flipping the customer's own status, so the
 * decision has an audit trail: who, when, and why — not just the final
 * PENDING → VERIFIED/REJECTED flip with nothing behind it.
 */
const decideSchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
  note: z.string().min(1, 'A note explaining the decision is required'),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const staff = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = decideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
  }
  if (customer.verificationStatus !== 'PENDING') {
    return NextResponse.json({ error: 'This customer is not awaiting review.' }, { status: 400 });
  }

  const [, record] = await prisma.$transaction([
    prisma.customer.update({
      where: { id },
      data: { verificationStatus: parsed.data.status },
    }),
    prisma.verificationRecord.create({
      data: {
        customerId: id,
        documentType: 'MANUAL_REVIEW',
        provider: 'STAFF',
        result: parsed.data.note,
        status: parsed.data.status,
        reviewedById: staff.id,
      },
    }),
  ]);

  // After the transaction commits: the notification must never run inside
  // it, and it must never fail the decision (it is best-effort by design).
  await notifyVerificationStatus({
    customerId: id,
    status: parsed.data.status,
    reason: parsed.data.note,
  });

  return NextResponse.json({ status: parsed.data.status, record });
};
