import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { discountTierCreateSchema } from '@/types/discount';
import { recordPricingChange } from '@/lib/pricing/audit';

/**
 * Discount tier configuration — PRD §6.4. Restricted to Administrator
 * (adding new tiers to vehicle types). Every handler re-checks the
 * session server-side (IMPLEMENT.md §12).
 *
 * Read access: any staff session can view discount tiers.
 * Write access: Administrator only.
 */
export const GET = async () => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN');

  const discountTiers = await prisma.discountTier.findMany({
    include: {
      vehicleType: { select: { id: true, name: true } },
    },
    orderBy: [{ vehicleType: { name: 'asc' } }, { minDays: 'asc' }],
  });

  return NextResponse.json({ discountTiers });
};

export const POST = async (request: NextRequest) => {
  // Adding a new discount tier is an Administrator action
  const user = await requireRole('ADMIN');

  const body = await request.json();
  const parsed = discountTierCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Verify vehicle type exists
  const vehicleType = await prisma.vehicleType.findUnique({
    where: { id: parsed.data.vehicleTypeId },
  });
  if (!vehicleType) {
    return NextResponse.json({ error: 'Vehicle type not found' }, { status: 404 });
  }

  // Check for duplicate minDays for same vehicle type
  const existing = await prisma.discountTier.findFirst({
    where: {
      vehicleTypeId: parsed.data.vehicleTypeId,
      minDays: parsed.data.minDays,
    },
  });
  if (existing) {
    return NextResponse.json(
      {
        error: `A discount tier with ${parsed.data.minDays} minimum days already exists for this vehicle type`,
      },
      { status: 409 },
    );
  }

  const discountTier = await prisma.$transaction(async (tx) => {
    const created = await tx.discountTier.create({
      data: {
        vehicleTypeId: parsed.data.vehicleTypeId,
        minDays: parsed.data.minDays,
        discountPct: parsed.data.discountPct,
      },
      include: { vehicleType: { select: { id: true, name: true } } },
    });

    // Audit log
    await recordPricingChange(tx, {
      entity: 'DISCOUNT_TIER',
      entityId: created.id,
      entityLabel: `${vehicleType.name} ${created.minDays}d`,
      field: 'create',
      oldValue: 'N/A',
      newValue: `${created.minDays}d @ ${created.discountPct}%`,
      changedById: user.id,
    });

    return created;
  });

  return NextResponse.json({ discountTier }, { status: 201 });
};
