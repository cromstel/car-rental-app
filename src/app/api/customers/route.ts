import { NextResponse, type NextRequest } from 'next/server';
import type { VerificationStatus } from '@prisma/client';
import { randomBytes } from 'crypto';

import { prisma } from '@/lib/db/prisma';
import { requireApiRole } from '@/lib/auth/api-staff-session';
import { handleApiError } from '@/lib/api-error';
import { customerAuth } from '@/lib/auth/customer';
import { paginationQuerySchema } from '@/types/common';
import { adminCustomerCreateSchema } from '@/types/customer';

const VERIFICATION_STATUSES: VerificationStatus[] = ['PENDING', 'VERIFIED', 'REJECTED'];
const isVerificationStatus = (value: string | undefined): value is VerificationStatus =>
  value !== undefined && (VERIFICATION_STATUSES as string[]).includes(value);

/**
 * Customer directory — PRD §6.14: "search, verification status, history,
 * blacklist, loyalty tier." Readable by any staff session; the mutating
 * blacklist endpoint (`[id]/blacklist/route.ts`) is more tightly gated.
 */
export const GET = async (request: NextRequest) => {
  try {
    await requireApiRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsedPagination = paginationQuerySchema.safeParse(searchParams);
    const page = parsedPagination.success ? parsedPagination.data.page : 1;
    const pageSize = parsedPagination.success ? parsedPagination.data.pageSize : 10;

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
      ...(blacklistedParam !== null && blacklistedParam !== undefined && blacklistedParam !== ''
        ? { blacklisted: blacklistedParam === 'true' }
        : {}),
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
  } catch (error: any) {
    return handleApiError(error);
  }
};

export const POST = async (request: NextRequest) => {
  try {
    await requireApiRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

    const body = await request.json();
    const parsed = adminCustomerCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;

    const existing = await prisma.customer.findFirst({
      where: {
        OR: [
          { email: input.email },
          { phone: input.phone },
        ],
      },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: 'A customer with this email or phone already exists.' },
        { status: 409 },
      );
    }

    const tempPassword = randomBytes(12).toString('base64url');
    const signUpResponse = await customerAuth.api.signUpEmail({
      body: {
        email: input.email,
        password: tempPassword,
        name: `${input.firstName} ${input.lastName}`,
        firstName: input.firstName,
        lastName: input.lastName,
        dateOfBirth: input.dateOfBirth ?? new Date('1990-01-01'),
        phone: input.phone,
        ...(input.residentialAddress ? { residentialAddress: input.residentialAddress } : {}),
        ...(input.idType ? { idType: input.idType } : {}),
        ...(input.idNumber ? { idNumber: input.idNumber } : {}),
        ...(input.licenseNumber ? { licenseNumber: input.licenseNumber } : {}),
        ...(input.licenseExpiry ? { licenseExpiry: input.licenseExpiry } : {}),
      },
      asResponse: true,
    });

    if (!signUpResponse.ok) {
      const errData = await signUpResponse.json().catch(() => ({}));
      return NextResponse.json({ error: errData.message || 'Failed to create customer auth record' }, { status: 400 });
    }

    const { user } = (await signUpResponse.json()) as { user: { id: string } };

    if (input.accountType || input.verificationStatus) {
      await prisma.customer.update({
        where: { id: user.id },
        data: {
          ...(input.accountType ? { accountType: input.accountType } : {}),
          ...(input.verificationStatus ? { verificationStatus: input.verificationStatus } : {}),
          emailVerified: true,
        },
      });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        accountType: true,
        fullName: true,
        email: true,
        phone: true,
        verificationStatus: true,
        blacklisted: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ customer, temporaryPassword: tempPassword }, { status: 201 });
  } catch (error: any) {
    return handleApiError(error);
  }
};
