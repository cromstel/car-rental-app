import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Blacklist toggle — PRD §6.14. More tightly gated than the read side of
 * customer management: only a Branch Manager or above can flag/unflag an
 * account, since it directly blocks that customer's ability to book
 * (checkBookingEligibility, lib/booking/eligibility.ts, already refuses a
 * blacklisted customer — this is the only place that flag is ever set).
 */
const blacklistSchema = z.object({
  blacklisted: z.boolean(),
  reason: z.string().optional(),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = blacklistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const customer = await prisma.customer.findUnique({ where: { id } });
  if (!customer) {
    return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
  }

  const updated = await prisma.customer.update({
    where: { id },
    data: {
      blacklisted: parsed.data.blacklisted,
      blacklistReason: parsed.data.blacklisted ? (parsed.data.reason ?? null) : null,
    },
  });

  return NextResponse.json({ customer: updated });
};
