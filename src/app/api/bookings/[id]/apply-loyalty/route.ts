import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { redemptionValue, pointsForRedemption, calculateTier } from '@/lib/loyalty';

/**
 * Apply loyalty points to a booking at checkout — PRD §6.11.
 *
 * Redeems points for a discount on the booking total. Only the booking's
 * owner can call this. Points are deducted from the loyalty account and
 * the booking's total is adjusted. The discount is capped at the booking
 * total (cannot make total negative).
 */

const applyLoyaltySchema = z.object({
  pointsToRedeem: z.number().int().positive(),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: { customer: { include: { loyaltyAccount: true } } },
  });

  if (!booking || booking.customerId !== customerSession.id) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  if (booking.status !== 'PENDING' && booking.status !== 'CONFIRMED') {
    return NextResponse.json(
      { error: 'Loyalty points can only be applied to pending or confirmed bookings' },
      { status: 409 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 });
  }

  const parsed = applyLoyaltySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { pointsToRedeem } = parsed.data;

  // Check if customer has a loyalty account with enough points
  const loyaltyAccount = booking.customer.loyaltyAccount;
  if (!loyaltyAccount || loyaltyAccount.pointsBalance < pointsToRedeem) {
    return NextResponse.json(
      { error: 'Insufficient loyalty points', available: loyaltyAccount?.pointsBalance ?? 0 },
      { status: 400 },
    );
  }

  // Calculate discount value from points
  const discountGhs = redemptionValue(pointsToRedeem);
  if (discountGhs <= 0) {
    return NextResponse.json({ error: 'Points value too low for any discount' }, { status: 400 });
  }

  // Cap discount at booking total (cannot exceed totalGhs)
  const currentTotal = Number(booking.totalGhs);
  const effectiveDiscount = Math.min(discountGhs, currentTotal);
  const newTotal = currentTotal - effectiveDiscount;

  // Calculate points actually used (may be less than requested if capped)
  const actualPointsUsed = pointsForRedemption(effectiveDiscount);

  const updated = await prisma.$transaction(async (tx) => {
    // Deduct points from loyalty account
    const updatedAccount = await tx.loyaltyAccount.update({
      where: { id: loyaltyAccount.id },
      data: {
        pointsBalance: { decrement: actualPointsUsed },
        tier: calculateTier(loyaltyAccount.pointsBalance - actualPointsUsed),
      },
    });

    // Record ledger entry
    await tx.loyaltyLedgerEntry.create({
      data: {
        loyaltyAccountId: loyaltyAccount.id,
        points: -actualPointsUsed,
        reason: `Redeemed for booking ${booking.id} discount`,
      },
    });

    // Update booking with loyalty discount
    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: {
        discountGhs: Number(booking.discountGhs) + effectiveDiscount,
        totalGhs: newTotal,
      },
    });

    return { booking: updatedBooking, account: updatedAccount };
  });

  return NextResponse.json({
    booking: {
      id: updated.booking.id,
      totalGhs: updated.booking.totalGhs,
      discountGhs: updated.booking.discountGhs,
    },
    loyalty: {
      pointsBalance: updated.account.pointsBalance,
      tier: updated.account.tier,
      pointsRedeemed: actualPointsUsed,
      discountAppliedGhs: effectiveDiscount,
    },
  });
};
