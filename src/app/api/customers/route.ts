import { NextResponse, type NextRequest } from 'next/server';
import type { VerificationStatus } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { paginationQuerySchema } from '@/types/common';

const VERIFICATION_STATUSES: VerificationStatus[] = ['PENDING', 'VERIFIED', 'REJECTED'];
const isVerificationStatus = (value: string | undefined): value is VerificationStatus =>
  value !== undefined && (VERIFICATION_STATUSES as string[]).includes(value);

/**
 * Customer directory — PRD §6.14: "search, verification status, history,
 * blacklist, loyalty tier." Readable by any staff session; the mutating
 * blacklist endpoint (`[id]/blacklist/route.ts`) is more tightly gated.
 *
 * `q` searches name/email/phone with a case-insensitive contains match —
 * SQLite has no full-text index here, and the customer list is not large
 * enough yet to need one.
 */
export const GET = async (request: NextRequest) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const q = request.nextUrl.searchParams.get('q')?.trim();
  const verificationStatusParam =
    request.nextUrl.searchParams.get('verificationStatus') ?? undefined;
  const verificationStatus = isVerificationStatus(verificationStatusParam)
    ? verificationStatusParam
    : undefined;
  const blacklistedParam = request.nextUrl.searchParams.get('blacklisted');

  const where = {
    ...(q
      ? {
          OR: [
            { id: { contains: q } },
            { fullName: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
          ],
        }
      : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(blacklistedParam !== null ? { blacklisted: blacklistedParam === 'true' } : {}),
  };

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        accountType: true,
        fullName: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        verificationStatus: true,
        blacklisted: true,
        createdAt: true,
        loyaltyAccount: { select: { tier: true, pointsBalance: true } },
        corporateProfile: { select: { companyName: true, approvalStatus: true } },
      },
    }),
    prisma.customer.count({ where }),
  ]);

  return NextResponse.json({ customers, total, page, pageSize });
};
