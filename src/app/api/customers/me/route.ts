import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getCustomerSessionOrNull } from '@/lib/auth/require-customer-session';
import { storeCustomerProfileImage, ImageValidationError } from '@/lib/image/customer-upload';
import { z } from 'zod';

const updateCustomerProfileSchema = z.object({
  firstName: z.string().min(2, 'First name is required').optional(),
  lastName: z.string().min(2, 'Last name is required').optional(),
  phone: z.string().optional(),
  image: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
});

export const GET = async () => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const record = await prisma.customer.findUniqueOrThrow({
    where: { id: customer.id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      fullName: true,
      email: true,
      phone: true,
      dateOfBirth: true,
      gender: true,
      nationality: true,
      emailVerified: true,
      phoneVerified: true,
      verificationStatus: true,
      idType: true,
      idNumber: true,
      idDocumentUrl: true,
      licenseNumber: true,
      licenseDocumentUrl: true,
      licenseExpiry: true,
      residentialAddress: true,
      streetAddress: true,
      postalCode: true,
      city: true,
      region: true,
      country: true,
      ghanaPostGpsCode: true,
      emergencyContactName: true,
      emergencyContactPhone: true,
      emergencyContactRelation: true,
      image: true,
    },
  });

  return NextResponse.json({ customer: record });
};

export const PATCH = async (request: NextRequest) => {
  const customer = await getCustomerSessionOrNull();
  if (!customer) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = updateCustomerProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { firstName, lastName, phone, imageBase64, imageMimeType, image } = parsed.data;
    const fullName =
      firstName !== undefined && lastName !== undefined ? `${firstName} ${lastName}` : undefined;

    let newImageUrl = image;
    if (imageBase64 && imageMimeType) {
      try {
        const buffer = Buffer.from(imageBase64, 'base64');
        const stored = await storeCustomerProfileImage(buffer, imageMimeType, {
          fullName: customer.fullName || 'customer',
          id: customer.id,
        });
        newImageUrl = stored.fullUrl;
      } catch (err) {
        if (err instanceof ImageValidationError) {
          return NextResponse.json({ error: err.message }, { status: 400 });
        }
        throw err;
      }
    }

    const updated = await prisma.customer.update({
      where: { id: customer.id },
      data: {
        ...(firstName !== undefined ? { firstName } : {}),
        ...(lastName !== undefined ? { lastName } : {}),
        ...(fullName !== undefined ? { fullName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(newImageUrl !== undefined ? { image: newImageUrl } : {}),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        fullName: true,
        email: true,
        phone: true,
        residentialAddress: true,
        streetAddress: true,
        postalCode: true,
        city: true,
        region: true,
        country: true,
        image: true,
        verificationStatus: true,
      },
    });

    return NextResponse.json({ success: true, customer: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update profile' },
      { status: 500 },
    );
  }
};
