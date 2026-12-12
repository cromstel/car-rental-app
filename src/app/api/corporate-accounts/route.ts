import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
});

export async function GET(request: NextRequest) {
  await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');

  const { searchParams } = request.nextUrl;
  const { page, limit, status } = paginationSchema.parse({
    page: searchParams.get('page'),
    limit: searchParams.get('limit'),
    status: searchParams.get('status'),
  });

  const skip = (page - 1) * limit;

  const [accounts, total] = await Promise.all([
    prisma.customer.findMany({
      where: {
        accountType: 'CORPORATE',
        corporateProfile: {
          approvalStatus: status || undefined,
        },
      },
      include: {
        corporateProfile: true,
      },
      skip,
      take: limit,
      orderBy: {
        createdAt: 'desc',
      },
    }),
    prisma.customer.count({
      where: {
        accountType: 'CORPORATE',
        corporateProfile: {
          approvalStatus: status || undefined,
        },
      },
    }),
  ]);

  return NextResponse.json({
    accounts,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
}
