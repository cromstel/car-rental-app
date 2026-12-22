import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';
import { isOtpExpired, otpMatches } from '@/lib/auth/phone-otp';
import { checkRateLimit } from '@/lib/redis';

/**
 * Phone verification, step 2 — PRD §6.1. Sets `phoneVerified = true` only
 * once a code matching the hash just sent, and not yet expired, comes
 * back. The OTP fields are cleared on both success (used up) and repeated
 * failure past the rate limit below, so a stale hash never lingers to be
 * guessed at leisure.
 */
const verifyOtpSchema = z.object({
  code: z.string().min(6).max(6),
});

export const POST = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(`phone-otp-verify:${customer.id}`, 5, 60 * 10);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many attempts. Request a new code and try again.' },
      { status: 429 },
    );
  }

  const body = await request.json();
  const parsed = verifyOtpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const record = await prisma.customer.findUniqueOrThrow({
    where: { id: customer.id },
    select: { phoneOtpHash: true, phoneOtpExpiresAt: true },
  });

  if (!record.phoneOtpHash || !record.phoneOtpExpiresAt) {
    return NextResponse.json(
      { error: 'No verification code is pending. Request a new one.' },
      { status: 400 },
    );
  }

  if (isOtpExpired(record.phoneOtpExpiresAt)) {
    return NextResponse.json(
      { error: 'This code has expired. Request a new one.' },
      { status: 400 },
    );
  }

  if (!otpMatches(parsed.data.code, record.phoneOtpHash)) {
    return NextResponse.json({ error: 'Incorrect code.' }, { status: 400 });
  }

  await prisma.customer.update({
    where: { id: customer.id },
    data: { phoneVerified: true, phoneOtpHash: null, phoneOtpExpiresAt: null },
  });

  return NextResponse.json({ verified: true });
};
