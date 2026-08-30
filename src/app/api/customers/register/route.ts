import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { customerAuth } from '@/lib/auth/customer';
import { generateOtpCode, hashOtpCode, otpExpiresAt } from '@/lib/auth/phone-otp';
import { verifyTurnstileToken } from '@/lib/auth/turnstile';
import { sendSms } from '@/lib/notifications/sms';
import { checkRateLimit } from '@/lib/redis';
import { registrationSchema } from '@/types/customer';

/**
 * Custom registration orchestration — PRD §6.1. NOT one of Better Auth's
 * own routes: Better Auth's `/sign-up/email` only knows how to create the
 * auth identity (email, password, name, and whatever `additionalFields`
 * are declared in lib/auth/customer.ts). Registration here also collects
 * KYC/profile fields (DOB, phone, address, Ghana Post GPS code, ID/license
 * info, emergency contact, and — for Corporate — company/TIN/billing
 * contact) that live on the Customer/CorporateProfile tables but aren't
 * part of Better Auth's own schema. This route:
 *   1. Verifies the Turnstile token server-side (IMPLEMENT.md §12)
 *   2. Rejects a duplicate email/phone/idNumber before creating anything
 *      (IMPLEMENT.md §12 — "surface a clear message rather than silently
 *      creating a duplicate")
 *   3. Calls Better Auth's server API to create the auth identity + session
 *   4. Fills in the remaining domain fields on that same Customer row
 *      (Better Auth's Prisma adapter IS our Customer table, per the
 *      modelName mapping in lib/auth/customer.ts — no second insert)
 *   5. Forwards Better Auth's Set-Cookie response so the browser session
 *      is established in one round trip
 *
 * UNVERIFIED IN THIS SESSION — see PROGRESS.md: `prisma generate` never
 * ran here, so this route has not been exercised against a real database.
 */
export const POST = async (request: NextRequest) => {
  const body = await request.json();
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

  const ip = request.headers.get('x-forwarded-for') ?? 'unknown';
  const rateLimit = await checkRateLimit(`register:${ip}`, 5, 60 * 15);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Try again later.' },
      { status: 429 },
    );
  }

  const turnstile = await verifyTurnstileToken(input.turnstileToken, ip);
  if (!turnstile.success) {
    return NextResponse.json({ error: 'CAPTCHA verification failed' }, { status: 400 });
  }

  // Duplicate-account prevention — email, phone, or ID number (IMPLEMENT.md §12).
  const existing = await prisma.customer.findFirst({
    where: { OR: [{ email: input.email }, { phone: input.phone }, { idNumber: input.idNumber }] },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: 'An account already exists with this email, phone number, or ID number.' },
      { status: 409 },
    );
  }

  const signUpResponse = await customerAuth.api.signUpEmail({
    body: { email: input.email, password: input.password, name: input.fullName },
    asResponse: true,
  });

  if (!signUpResponse.ok) {
    return signUpResponse;
  }

  const { user } = (await signUpResponse.clone().json()) as { user: { id: string } };

  await prisma.customer.update({
    where: { id: user.id },
    data: {
      accountType: input.accountType,
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      nationality: input.nationality,
      phone: input.phone,
      secondaryPhone: input.secondaryPhone,
      residentialAddress: input.residentialAddress,
      city: input.city,
      region: input.region,
      ghanaPostGpsCode: input.ghanaPostGpsCode,
      idType: input.idType,
      idNumber: input.idNumber,
      licenseNumber: input.licenseNumber,
      licenseIssuingAuthority: input.licenseIssuingAuthority,
      licenseExpiry: input.licenseExpiry,
      emergencyContactName: input.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone,
      emergencyContactRelation: input.emergencyContactRelation,
      ...(input.accountType === 'CORPORATE'
        ? {
            corporateProfile: {
              create: {
                companyName: input.companyName,
                tin: input.tin,
                billingContactName: input.billingContactName,
                billingContactPhone: input.billingContactPhone,
              },
            },
          }
        : {}),
    },
  });

  // Phone verification SMS OTP — email verification is already sent by
  // Better Auth's own emailVerification.sendVerificationEmail hook
  // (lib/auth/customer.ts); phone has no Better Auth plugin of its own, so
  // this is the same generate/hash/store/send sequence
  // POST /api/customers/me/phone/send-otp uses for a resend, run once here
  // at signup so the customer already has a code waiting on the next
  // screen instead of needing to tap "send code" first.
  const code = generateOtpCode();
  await prisma.customer.update({
    where: { id: user.id },
    data: { phoneOtpHash: hashOtpCode(code), phoneOtpExpiresAt: otpExpiresAt() },
  });
  await sendSms({ to: input.phone, template: 'phone-verification-otp', data: { otp: code } });

  return signUpResponse; // forwards Set-Cookie so the browser session is established
};
