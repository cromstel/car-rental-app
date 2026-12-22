import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Staff manual-review queue — PRD §6.1: "Staff manual-review queue for
 * inconclusive verifications." Identity verification isn't branch-scoped
 * (a customer isn't tied to one branch), so any staff session can see and
 * act on it — same visibility posture as GET /api/geofences.
 *
 * Lists customers with `verificationStatus = PENDING` who have actually
 * submitted something to review (at least the phone verified and one
 * document uploaded) — a customer who just registered and hasn't gotten
 * that far yet would only clutter the queue with nothing for staff to
 * look at.
 */
export const GET = async (request: NextRequest) => {
  await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const readyOnly = request.nextUrl.searchParams.get('readyOnly') !== 'false';

  const customers = await prisma.customer.findMany({
    where: {
      verificationStatus: 'PENDING',
      ...(readyOnly
        ? {
            phoneVerified: true,
            idDocumentUrl: { not: null },
            licenseDocumentUrl: { not: null },
          }
        : {}),
    },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      accountType: true,
      emailVerified: true,
      phoneVerified: true,
      idType: true,
      idNumber: true,
      idDocumentUrl: true,
      licenseNumber: true,
      licenseExpiry: true,
      licenseDocumentUrl: true,
      createdAt: true,
      verificationRecords: { orderBy: { createdAt: 'desc' }, take: 5 },
    },
  });

  return NextResponse.json({ customers });
};
