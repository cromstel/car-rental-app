import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { customerAuth } from '@/lib/auth/customer';
import { generateOtpCode, hashOtpCode, otpExpiresAt } from '@/lib/auth/phone-otp';
import { verifyTurnstileToken } from '@/lib/auth/turnstile';
import { sendSms } from '@/lib/notifications/sms';
import { checkRateLimit } from '@/lib/redis';
import { registrationSchema } from '@/types/customer';
import { formatAddress } from '@/types/common';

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
 *      (dateOfBirth, phone, residentialAddress, ghanaPostGpsCode, idType,
 *      idNumber, licenseNumber, licenseExpiry) as additionalFields — see
 *      the long comment in lib/auth/customer.ts for why this is load-
 *      bearing rather than a style choice: without it, Better Auth's
 *      Prisma adapter calls `customer.create()` missing those columns and
 *      every signup fails.
 *   4. Fills in the remaining OPTIONAL domain fields on that same Customer
 *      row (Better Auth's Prisma adapter IS our Customer table, per the
 *      modelName mapping in lib/auth/customer.ts — no second insert) —
 *      gender, nationality, emergency contact, and the CorporateProfile
 *      nested create, none of which blocks step 3 from succeeding
 *   5. Forwards Better Auth's Set-Cookie response so the browser session
 *      is established in one round trip
 */
/**
 * Enforce the same password complexity policy the client-side
 * registrationSchema applies, but on the server path too. Better Auth's
 * public `/sign-up/email` endpoint only checks the 6-character floor
 * (minPasswordLength in lib/auth/customer.ts), so a caller who bypasses the
 * client form and hits that endpoint directly could sign up with a weak
 * password. This runs before any Better Auth call, so it is the server-side
 * gate the client form cannot be trusted to replace.
 */
type SignUpBody = {
  email: string;
  password: string;
  name: string;
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  phone: string;
  residentialAddress?: string;
  ghanaPostGpsCode?: string;
  idType?: string;
  idNumber?: string;
  licenseNumber?: string;
  licenseExpiry?: Date;
};

const validatePasswordPolicy = (password: string): string | null => {
  if (password.length < 6) return 'Password must be at least 6 characters.';
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must contain a number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain a special character.';
  return null;
};

export const POST = async (request: NextRequest) => {
  const body = await request.json();
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

  const passwordError = validatePasswordPolicy(input.password);
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 });
  }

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
  // The ID number is optional now (collected at checkout), so it only
  // participates in the lookup when the customer actually supplied one —
  // otherwise an absent ID number would match every unregistered row.
  const existing = await prisma.customer.findFirst({
    where: {
      OR: [
        { email: input.email },
        { phone: input.phone },
        ...(input.idNumber ? [{ idNumber: input.idNumber }] : []),
      ],
    },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: 'An account already exists with this email, phone number, or ID number.' },
      { status: 409 },
    );
  }

  // The form card collects the address in parts (Street Name, Postal/GPS
  // Code, Region, City, Country); `residentialAddress` is the flattened
  // one-line form the Customer column stores and every display surface
  // prints. Flattened HERE, on the server, from the validated parts —
  // never from whatever the client claimed, so the stored line always
  // agrees with the stored parts.
  const residentialAddress = formatAddress({
    streetAddress: input.streetAddress,
    city: input.city,
    region: input.region,
    postalCode: input.postalCode,
    country: input.country,
  });

  const signUpBody = {
      email: input.email,
      password: input.password,
      name: `${input.firstName} ${input.lastName}`.trim(),
      // NOT NULL, no schema default — must be present on the initial
      // create() or Better Auth's Prisma adapter throws (see the header
      // comment and lib/auth/customer.ts's additionalFields comment).
      firstName: input.firstName,
      lastName: input.lastName,
      dateOfBirth: input.dateOfBirth,
      phone: input.phone,
      // The deferred fields below are nullable on the Customer row and
      // declared `required: false` in lib/auth/customer.ts, so they may be
      // omitted entirely. They are only sent when the customer supplied
      // them — a customer who registered before the checkout-time profile
      // step existed must not be blocked by an undefined value.
      ...(residentialAddress || input.residentialAddress
        ? { residentialAddress: residentialAddress || input.residentialAddress }
        : {}),
      ...(input.ghanaPostGpsCode ? { ghanaPostGpsCode: input.ghanaPostGpsCode } : {}),
      ...(input.idType ? { idType: input.idType } : {}),
      ...(input.idNumber ? { idNumber: input.idNumber } : {}),
      ...(input.licenseNumber ? { licenseNumber: input.licenseNumber } : {}),
      ...(input.licenseExpiry ? { licenseExpiry: input.licenseExpiry } : {}),
    } as unknown as SignUpBody;

      const signUpResponse = await customerAuth.api.signUpEmail({
    body: signUpBody,
    asResponse: true,
  });

  if (!signUpResponse.ok) {
    return signUpResponse;
  }

  const { user } = (await signUpResponse.clone().json()) as { user: { id: string } };

  // Everything below is nullable in the schema, so none of it blocks the
  // row that already exists from step 3 above.
  await prisma.customer.update({
    where: { id: user.id },
    data: {
      accountType: input.accountType,
      gender: input.gender,
      nationality: input.nationality,
      secondaryPhone: input.secondaryPhone,
      city: input.city,
      region: input.region,
      // Structured address parts — stored alongside the flattened
      // `residentialAddress` so dispatch, geofencing and reporting can
      // read the parts without re-parsing a string.
      streetAddress: input.streetAddress || null,
      postalCode: input.postalCode || null,
      country: input.country || 'Ghana',
      licenseIssuingAuthority: input.licenseIssuingAuthority || null,
      emergencyContactName: input.emergencyContactName || null,
      emergencyContactPhone: input.emergencyContactPhone || null,
      emergencyContactRelation: input.emergencyContactRelation || null,
      ...(input.accountType === 'CORPORATE'
        ? {
            corporateProfile: {
              create: {
                companyName: input.companyName,
                tin: input.tin,
                billingContactName: input.billingContactName,
                billingContactPhone: input.billingContactPhone,
                // Structured billing address, flattened server-side from
                // the validated parts for the same reason as the
                // residential address above.
                billingAddress: formatAddress({
                  streetAddress: input.billingStreet,
                  city: input.billingCity,
                  region: input.billingRegion,
                  postalCode: input.billingPostalCode,
                  country: input.billingCountry,
                }) || null,
                billingStreet: input.billingStreet || null,
                billingPostalCode: input.billingPostalCode || null,
                billingCity: input.billingCity || null,
                billingRegion: input.billingRegion || null,
                billingCountry: input.billingCountry || null,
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
