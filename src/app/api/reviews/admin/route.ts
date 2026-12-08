import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

export const GET = async () => {
  try {
    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ reviews });
  } catch {
    return NextResponse.json({ reviews: [] });
  }
};
