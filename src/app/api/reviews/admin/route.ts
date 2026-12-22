import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

export const GET = async () => {
  try {
    await requireRole('GLOBAL_SUPER_ADMIN', 'BRANCH_MANAGER', 'CUSTOMER_SUPPORT');
    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ reviews });
  } catch (error: any) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unauthorized' },
      { status: 401 },
    );
  }
};
