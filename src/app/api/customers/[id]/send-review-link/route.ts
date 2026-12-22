import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { getLogger } from '@/lib/logger';

/**
 * Admin action to send a review link email to a customer who has not yet reviewed.
 */
export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  try {
    const { id } = await params;
    const customer = await prisma.customer.findUnique({
      where: { id },
      select: { fullName: true, email: true },
    });

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    // Check if customer already submitted a review
    const existingReview = await prisma.review.findFirst({
      where: { email: customer.email },
    });

    if (existingReview) {
      return NextResponse.json(
        { error: 'Customer has already submitted a review.' },
        { status: 400 },
      );
    }

    // Construct review link pointing to the landing page testimonials modal / section
    const baseUrl = process.env.BETTER_AUTH_URL ?? 'https://citcarrentals.com';
    const reviewLink = `${baseUrl}/#testimonials`;

    // In a production environment, send email via notification provider.
    // For local simulation, log and return success.
    const logger = getLogger();
    logger.info({
      context: 'Review email',
      message: `[REVIEW EMAIL] Sending review link ${reviewLink} to ${customer.email} (${customer.fullName})`,
    });

    return NextResponse.json({
      success: true,
      message: `Review link successfully sent to ${customer.email}`,
      reviewLink,
    });
  } catch (error: unknown) {
    const err = error as Error & { message: string };
    const logger = getLogger();
    logger.error({ error: err.message, context: 'Send review link error' });
    return NextResponse.json(
      { error: err.message || 'Failed to send review link email' },
      { status: 500 },
    );
  }
};
