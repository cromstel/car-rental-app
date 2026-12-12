import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';
import { profileCompletionSchema } from '@/types/customer';
import { formatAddress } from '@/types/common';

/**
 * Checkout-time profile completion — PRD §6.1.
 *
 * Registration asks for the minimum that lets a customer create an
 * account and log in (first name, last name, date of birth, phone,
 * email, password). The residential address, Ghana Post GPS code, ID
 * details, driver's licence and emergency contact are collected HERE,
 * at booking checkout, by this route.
 *
 * **Why the split.** A customer who registers and then abandons a
 * booking should not have typed their licence number into a form that
 * will never be used; a customer who has already driven with us should
 * not have to re-enter it at every checkout. This route is the
 * "complete your profile" step — it is idempotent, it overwrites with
 * fresher data, and it never touches the auth identity.
 *
 * **What it does NOT do.** It does not set `verificationStatus` to
 * VERIFIED. That decision belongs to a human reviewer (the staff manual
 * review queue, /admin/verifications), not to "a form was filled in".
 * A successful call here moves the customer from PROFILE_INCOMPLETE to
 * whatever their verification status already was.
 *
 * **Server-side validation is mandatory** (CLAUDE.md §"Forms &
 * Validation"): the client-side form is UX, this is the gate. The
 * schema is the same one the form uses, so the two cannot drift.
 */
export const POST = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const body = await request.json();
  const parsed = profileCompletionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const input = parsed.data;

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

  const updated = await prisma.customer.update({
    where: { id: customer.id },
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      fullName: `${input.firstName} ${input.lastName}`,
      residentialAddress,
      streetAddress: input.streetAddress || null,
      postalCode: input.postalCode || null,
      city: input.city || null,
      region: input.region || null,
      country: input.country || 'Ghana',
      ghanaPostGpsCode: input.ghanaPostGpsCode,
      idType: input.idType,
      idNumber: input.idNumber,
      licenseNumber: input.licenseNumber,
      licenseIssuingAuthority: input.licenseIssuingAuthority || null,
      licenseExpiry: input.licenseExpiry,
      emergencyContactName: input.emergencyContactName,
      emergencyContactPhone: input.emergencyContactPhone,
      emergencyContactRelation: input.emergencyContactRelation,
    },
    select: {
      id: true,
      residentialAddress: true,
      ghanaPostGpsCode: true,
      idType: true,
      idNumber: true,
      licenseNumber: true,
      licenseExpiry: true,
      emergencyContactName: true,
      emergencyContactPhone: true,
      emergencyContactRelation: true,
    },
  });

  return NextResponse.json({ customer: updated });
};
