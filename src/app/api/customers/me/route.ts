import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';

/**
 * The signed-in customer's own verification state — PRD §6.1's
 * "Verification status handling: Pending → Verified/Rejected" needs
 * somewhere the customer can actually see it. Deliberately narrow: this
 * is the /verify page's data source, not a general profile endpoint.
 */
export const GET = async () => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const record = await prisma.customer.findUniqueOrThrow({
    where: { id: customer.id },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      emailVerified: true,
      phoneVerified: true,
      verificationStatus: true,
      idType: true,
      idDocumentUrl: true,
      licenseDocumentUrl: true,
      licenseExpiry: true,
    },
  });

  return NextResponse.json({ customer: record });
};
