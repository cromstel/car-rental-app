import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireApiRole } from '@/lib/auth/api-staff-session';
import { handleApiError } from '@/lib/api-error';
import { adminCustomerUpdateSchema } from '@/types/customer';

/**
 * Customer detail — PRD §6.14's "history" half of the customer management
 * screen: bookings, verification records and loyalty ledger in one call
 * so the admin detail page doesn't need four round trips.
 */
export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  try {
    await requireApiRole(
      'STAFF',
      'BRANCH_MANAGER',
      'FLEET_MANAGER',
      'FINANCE_ADMIN',
      'GLOBAL_SUPER_ADMIN',
    );
    const { id } = await params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        corporateProfile: true,
        loyaltyAccount: { include: { history: { orderBy: { createdAt: 'desc' }, take: 20 } } },
        verificationRecords: { orderBy: { createdAt: 'desc' } },
        bookings: {
          orderBy: { startDate: 'desc' },
          take: 20,
          include: { vehicle: { select: { make: true, model: true, plateNumber: true } } },
        },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    return NextResponse.json({ customer });
  } catch (error: any) {
    return handleApiError(error);
  }
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  try {
    await requireApiRole(
      'STAFF',
      'BRANCH_MANAGER',
      'FLEET_MANAGER',
      'FINANCE_ADMIN',
      'GLOBAL_SUPER_ADMIN',
    );
    const { id } = await params;

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = adminCustomerUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const input = parsed.data;
    const fullName =
      input.firstName !== undefined || input.lastName !== undefined
        ? `${input.firstName ?? existing.firstName} ${input.lastName ?? existing.lastName}`.trim()
        : undefined;

    const updated = await prisma.customer.update({
      where: { id },
      data: {
        ...(input.firstName !== undefined ? { firstName: input.firstName } : {}),
        ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
        ...(fullName !== undefined ? { fullName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.accountType !== undefined ? { accountType: input.accountType } : {}),
        ...(input.verificationStatus !== undefined
          ? { verificationStatus: input.verificationStatus }
          : {}),
        ...(input.residentialAddress !== undefined
          ? { residentialAddress: input.residentialAddress }
          : {}),
        ...(input.idType !== undefined ? { idType: input.idType } : {}),
        ...(input.idNumber !== undefined ? { idNumber: input.idNumber } : {}),
        ...(input.licenseNumber !== undefined ? { licenseNumber: input.licenseNumber } : {}),
        ...(input.licenseExpiry !== undefined ? { licenseExpiry: input.licenseExpiry } : {}),
        ...(input.blacklisted !== undefined ? { blacklisted: input.blacklisted } : {}),
        ...(input.blacklistReason !== undefined ? { blacklistReason: input.blacklistReason } : {}),
      },
    });

    return NextResponse.json({ customer: updated });
  } catch (error: any) {
    return handleApiError(error);
  }
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  try {
    await requireApiRole('BRANCH_MANAGER', 'GLOBAL_SUPER_ADMIN');
    const { id } = await params;

    const existing = await prisma.customer.findUnique({
      where: { id },
      include: { bookings: { select: { id: true }, take: 1 } },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    if (existing.bookings.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete customer with existing bookings. Consider blacklisting instead.' },
        { status: 400 },
      );
    }

    await prisma.customer.delete({ where: { id } });

    return NextResponse.json({ success: true, message: 'Customer deleted successfully' });
  } catch (error: any) {
    return handleApiError(error);
  }
};
