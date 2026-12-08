import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';

const reviewSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Valid email required'),
  rating: z.number().min(1).max(5),
  country: z.string().min(2, 'Country or location required'),
  role: z.string().optional(),
  comment: z.string().min(5, 'Review comment must be at least 5 characters'),
});

export const POST = async (request: NextRequest) => {
  try {
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const fullName = `${parsed.data.firstName} ${parsed.data.lastName}`.trim();

    const review = await prisma.review.create({
      data: {
        name: fullName,
        email: parsed.data.email,
        rating: parsed.data.rating,
        country: parsed.data.country,
        role: parsed.data.role ?? 'Customer',
        comment: parsed.data.comment,
        approved: true, // Auto-approve or moderate; set true for instant display
      },
    });

    return NextResponse.json({ success: true, review });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to submit review' },
      { status: 500 },
    );
  }
};

export const GET = async () => {
  try {
    const reviews = await prisma.review.findMany({
      where: { approved: true },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ reviews });
  } catch {
    return NextResponse.json({ reviews: [] });
  }
};
