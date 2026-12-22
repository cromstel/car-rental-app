import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireStaffSession } from '@/lib/auth/require-staff-session';
import { storeStaffProfileImage, ImageValidationError } from '@/lib/image/staff-upload';
import { z } from 'zod';

const updateProfileSchema = z.object({
  firstName: z.string().min(2, 'First name is required').optional(),
  lastName: z.string().min(2, 'Last name is required').optional(),
  phone: z.string().optional(),
  streetAddress: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
  image: z.string().optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
});

export const GET = async () => {
  try {
    const staff = await requireStaffSession();
    const user = await prisma.user.findUnique({
      where: { id: staff.id },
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
        role: true,
        department: true,
        branchId: true,
        branch: { select: { id: true, name: true } },
        mfaEnabled: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unauthorized' },
      { status: 401 },
    );
  }
};

export const PATCH = async (request: NextRequest) => {
  try {
    const staff = await requireStaffSession();
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const {
      firstName,
      lastName,
      phone,
      streetAddress,
      city,
      region,
      postalCode,
      country,
      imageBase64,
      imageMimeType,
      image,
    } = parsed.data;
    const fullName =
      firstName !== undefined && lastName !== undefined ? `${firstName} ${lastName}` : undefined;
    const residentialAddress = [streetAddress, postalCode, region, city, country]
      .filter(Boolean)
      .join(', ');

    let newImageUrl = image;
    if (imageBase64 && imageMimeType) {
      try {
        const buffer = Buffer.from(imageBase64, 'base64');
        const stored = await storeStaffProfileImage(buffer, imageMimeType);
        newImageUrl = stored.fullUrl;
      } catch (err) {
        if (err instanceof ImageValidationError) {
          return NextResponse.json({ error: err.message }, { status: 400 });
        }
        throw err;
      }
    }

    const updated = await prisma.user.update({
      where: { id: staff.id },
      data: {
        ...(firstName !== undefined ? { firstName } : {}),
        ...(lastName !== undefined ? { lastName } : {}),
        ...(fullName !== undefined ? { fullName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(streetAddress !== undefined ? { streetAddress } : {}),
        ...(city !== undefined ? { city } : {}),
        ...(region !== undefined ? { region } : {}),
        ...(postalCode !== undefined ? { postalCode } : {}),
        ...(country !== undefined ? { country } : {}),
        ...(streetAddress !== undefined ||
        city !== undefined ||
        region !== undefined ||
        postalCode !== undefined ||
        country !== undefined
          ? { residentialAddress }
          : {}),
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
        role: true,
        department: true,
      },
    });

    return NextResponse.json({ success: true, user: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update profile' },
      { status: 500 },
    );
  }
};
