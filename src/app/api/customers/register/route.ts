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
 *   3. Calls Better Auth's server API to create the auth identity + session,
 *      passing every NOT NULL Customer column with no schema default
 *      (name, email, password, dateOfBirth, phone, residentialAddress,
 *      ghanaPostGpsCode, idType, idNumber, licenseNumber, licenseExpiry) via
 *      additionalFields so Better Auth's Prisma adapter writes them into the
 *      Customer table in one transaction.
 *   4. Creates the associated emergency contact and (if CORPORATE) the
 *      CorporateProfile row.
 *   5. Sends a phone verification OTP if a phone number was supplied.
 */
export const POST = async (request: NextRequest) => {
  const ip = request.headers.get('x-forwarded-for') ?? '127.0.0.1';
  const allowed = await checkRateLimit(`register:${ip}`, 10, 60);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many registration attempts. Please try again later.' },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  const input = parsed.data;

  // 1. Verify Turnstile token server-side (IMPLEMENT.md §12)
  const turnstileValid = await verifyTurnstileToken(input.turnstileToken);
  if (!turnstileValid) {
    return NextResponse.json(
      { error: 'CAPTCHA verification failed. Please refresh and try again.' },
      { status: 400 },
    );
  }

  // 2. Pre-check for duplicate unique fields (email, phone, idNumber)
  const existing = await prisma.customer.findFirst({
    where: {
      OR: [
        { email: input.email },
        { phone: input.phone },
        { idNumber: input.idNumber },
      ],
    },
    select: { email: true, phone: true, idNumber: true },
  });

  if (existing) {
    return NextResponse.json(
      { error: 'An account already exists with this email, phone number, or ID number.' },
      { status: 409 },
    );
  }

  const signUpResponse = await customerAuth.api.signUpEmail({
    body: {
      email: input.email,
      password: input.password,
      name: input.fullName,
      // NOT NULL, no schema default — must be present on the initial
      // create() or Better Auth's Prisma adapter throws (see the header
      // comment and lib/auth/customer.ts's additionalFields comment).
      dateOfBirth: input.dateOfBirth,
      phone: input.phone,
      residentialAddress: input.residentialAddress,
      ghanaPostGpsCode: input.ghanaPostGpsCode,
      idType: input.idType,
      idNumber: input.idNumber,
      licenseNumber: input.licenseNumber,
      licenseExpiry: input.licenseExpiry,
    } as any,
    asResponse: true,
  });

  if (!signUpResponse.ok) {
    return signUpResponse;
  }

  // Retrieve the newly created customer record (created by Better Auth)
  const customer = await prisma.customer.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (!customer) {
    return NextResponse.json(
      { error: 'Account created in auth provider but customer record could not be located' },
      { status: 500 },
    );
  }

  const customerId = customer.id;

  // 4. Create Emergency Contact
  await prisma.emergencyContact.create({
    data: {
      customerId,
      name: input.emergencyContactName,
      phone: input.emergencyContactPhone,
      relationship: input.emergencyContactRelationship,
    },
  });

  // 5. If CORPORATE, create CorporateProfile
  if (input.accountType === 'CORPORATE' && input.corporate) {
    await prisma.customer.update({
      where: { id: customerId },
      data: { accountType: 'CORPORATE' },
    });

    await prisma.corporateProfile.create({
      data: {
        customerId,
        companyName: input.corporate.companyName,
        tin: input.corporate.tin,
        businessRegistrationNumber: input.corporate.businessRegistrationNumber,
        billingEmail: input.corporate.billingEmail,
        billingPhone: input.corporate.billingPhone,
        creditLimitGhs: input.corporate.creditLimitGhs ?? 10000,
        paymentTermsDays: input.corporate.paymentTermsDays ?? 30,
        status: 'PENDING',
      },
    });
  }

  // 6. Generate and send Phone OTP if phone verification is desired
  const otpCode = generateOtpCode();
  const otpHash = hashOtpCode(otpCode);
  const otpExpiresAtVal = otpExpiresAt();

  await prisma.customer.update({
    where: { id: customerId },
    data: {
      phoneOtpHash: otpHash,
      phoneOtpExpiresAt: otpExpiresAtVal,
    },
  });

  await sendSms({
    to: input.phone,
    message: `Your CIT Car Rentals verification code is ${otpCode}. It expires in 10 minutes.`,
  }).catch(() => {
    // Non-fatal: user can resend OTP from their profile/verification screen
  });

  // Forward the successful response from Better Auth (which sets the session cookies)
  return signUpResponse;
};
