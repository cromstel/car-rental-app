import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { discountTierUpdateSchema } from '@/types/discount';
import { recordPricingChange } from '@/lib/pricing/audit';

/**
 * Discount tier detail — PRD §6.4. Administrator only for edits/deletes.
 */
export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN');
  const { id } = await params;

  const discountTier = await prisma.discountTier.findUnique({
    where: { id },
    include: {
      vehicleType: { select: { id: true, name: true } },
    },
  });

  if (!discountTier) {
    return NextResponse.json({ error: 'Discount tier not found' }, { status: 404 });
  }

  return NextResponse.json({ discountTier });
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = discountTierUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.discountTier.findUnique({
    where: { id },
    include: { vehicleType: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Discount tier not found' }, { status: 404 });
  }

  // If minDays is changing, check for duplicates
  if (parsed.data.minDays !== undefined && parsed.data.minDays !== existing.minDays) {
    const duplicate = await prisma.discountTier.findFirst({
      where: {
        vehicleTypeId: existing.vehicleTypeId,
        minDays: parsed.data.minDays,
        NOT: { id },
      },
    });
    if (duplicate) {
      return NextResponse.json(
        {
          error: `A discount tier with ${parsed.data.minDays} minimum days already exists for this vehicle type`,
        },
        { status: 409 },
      );
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const updated = await tx.discountTier.update({
      where: { id },
      data: parsed.data,
      include: { vehicleType: { select: { id: true, name: true } } },
    });

    // Audit log for each changed field
    if (parsed.data.minDays !== undefined && parsed.data.minDays !== existing.minDays) {
      await recordPricingChange(tx, {
        entity: 'DISCOUNT_TIER',
        entityId: id,
        entityLabel: `${existing.vehicleType.name} ${existing.minDays}d`,
        field: 'minDays',
        oldValue: String(existing.minDays),
        newValue: String(parsed.data.minDays),
        changedById: user.id,
      });
    }
    if (
      parsed.data.discountPct !== undefined &&
      Number(parsed.data.discountPct) !== Number(existing.discountPct)
    ) {
      await recordPricingChange(tx, {
        entity: 'DISCOUNT_TIER',
        entityId: id,
        entityLabel: `${existing.vehicleType.name} ${existing.minDays}d`,
        field: 'discountPct',
        oldValue: String(existing.discountPct),
        newValue: String(parsed.data.discountPct),
        changedById: user.id,
      });
    }

    return updated;
  });

  return NextResponse.json({ discountTier: updated });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('ADMIN');
  const { id } = await params;

  const existing = await prisma.discountTier.findUnique({
    where: { id },
    include: { vehicleType: true },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Discount tier not found' }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.discountTier.delete({ where: { id } });

    // Audit log
    await recordPricingChange(tx, {
      entity: 'DISCOUNT_TIER',
      entityId: id,
      entityLabel: `${existing.vehicleType.name} ${existing.minDays}d`,
      field: 'delete',
      oldValue: `${existing.minDays}d @ ${existing.discountPct}%`,
      newValue: 'DELETED',
      changedById: user.id,
    });
  });

  return NextResponse.json({ deleted: true });
};
