import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';
import { generateOtpCode, hashOtpCode, otpExpiresAt } from '@/lib/auth/phone-otp';
import { sendSms } from '@/lib/notifications/sms';
import { checkRateLimit } from '@/lib/redis';

/**
 * Phone verification, step 1 — PRD §6.1: "phone verification (SMS OTP)...
 * required before an account is usable." Sends a 6-digit code to the
 * customer's own phone number on file (never a number supplied in the
 * request body — the whole point is proving the number already on the
 * account).
 */
export const POST = async () => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const rateLimit = await checkRateLimit(`phone-otp-send:${customer.id}`, 3, 60 * 10);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many OTP requests. Wait a few minutes and try again.' },
      { status: 429 },
    );
  }

  const record = await prisma.customer.findUniqueOrThrow({
    where: { id: customer.id },
    select: { phone: true, phoneVerified: true },
  });

  if (record.phoneVerified) {
    return NextResponse.json({ error: 'This phone number is already verified.' }, { status: 400 });
  }

  const code = generateOtpCode();
  await prisma.customer.update({
    where: { id: customer.id },
    data: { phoneOtpHash: hashOtpCode(code), phoneOtpExpiresAt: otpExpiresAt() },
  });

  await sendSms({ to: record.phone, template: 'phone-verification-otp', data: { otp: code } });

  return NextResponse.json({ sent: true });
};
