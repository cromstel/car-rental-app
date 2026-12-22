import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { getLogger } from '@/lib/logger';
import {
  diffPricingFields,
  recordPricingChanges,
  type PrismaTransactionClient,
} from '@/lib/pricing/audit';
import { DuplicateTierError, findDuplicateMinDays, validateTierFields } from '@/lib/pricing/tiers';
import { discountTierUpdateSchema } from '@/types/vehicle';

/**
 * Edit or remove one multi-day discount tier — PRD §4/§6.4,
 * TODO-CHECKLIST.md §4. Same role policy as the collection route
 * (see ../route.ts): Finance/Billing Admin or Administrator for writes,
 * any staff session for reads.
 *
 * The change and its audit row are written in ONE transaction — the same
 * guarantee the tax-rule and fee-rule routes make (GUIDE.md §5: "every
 * change you make here is recorded against your account with a timestamp").
 * A tier edit that commits while its audit row fails would leave the price
 * history quietly lying to the person who made the change.
 *
 * ASSUMPTION — deleting a tier that a past booking used is ALLOWED.
 * A Booking stores the discount it was actually quoted (`discountGhs`,
 * `baseAmountGhs`), so a deleted tier cannot rewrite a price that was
 * already agreed with a customer; and PricingAuditLog keeps the tier's
 * before/after history for anyone auditing that period. Blocking deletion
 * would also make a tier impossible to remove once it had been used once.
 * If CIT later wants "retire, don't delete" semantics, the fix is an
 * `active` flag on the model rather than a delete guard here.
 */
export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  const { id } = await params;

  const tier = await prisma.discountTier.findUnique({
    where: { id },
    include: { vehicleType: { select: { id: true, name: true } } },
  });
  if (!tier) {
    return NextResponse.json({ error: 'Discount tier not found' }, { status: 404 });
  }

  return NextResponse.json({
    tier: {
      id: tier.id,
      vehicleTypeId: tier.vehicleTypeId,
      vehicleTypeName: tier.vehicleType.name,
      minDays: tier.minDays,
      discountPct: tier.discountPct.toString(),
    },
  });
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const logger = getLogger();
  const { id } = await params;

  const body = await request.json();
  const parsed = discountTierUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.discountTier.findUnique({
    where: { id },
    include: { vehicleType: { select: { id: true, name: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Discount tier not found' }, { status: 404 });
  }

  const nextVehicleTypeId = parsed.data.vehicleTypeId ?? existing.vehicleTypeId;
  const nextMinDays = parsed.data.minDays ?? existing.minDays;
  const nextDiscountPct = parsed.data.discountPct ?? Number(existing.discountPct);

  const fieldProblem = validateTierFields(nextMinDays, nextDiscountPct);
  if (fieldProblem) {
    return NextResponse.json({ error: fieldProblem }, { status: 400 });
  }

  let { vehicleType } = existing;
  if (parsed.data.vehicleTypeId && parsed.data.vehicleTypeId !== existing.vehicleTypeId) {
    const target = await prisma.vehicleType.findUnique({
      where: { id: parsed.data.vehicleTypeId },
      select: { id: true, name: true },
    });
    if (!target) {
      return NextResponse.json({ error: 'Vehicle type not found' }, { status: 404 });
    }
    vehicleType = target;
  }

  const changes = diffPricingFields(
    {
      minDays: existing.minDays,
      discountPct: existing.discountPct.toString(),
      vehicleTypeId: existing.vehicleTypeId,
    },
    {
      ...(parsed.data.minDays === undefined ? {} : { minDays: String(parsed.data.minDays) }),
      ...(parsed.data.discountPct === undefined
        ? {}
        : { discountPct: String(parsed.data.discountPct) }),
      ...(parsed.data.vehicleTypeId === undefined
        ? {}
        : { vehicleTypeId: parsed.data.vehicleTypeId }),
    },
  );

  if (changes.length === 0) {
    return NextResponse.json({
      tier: {
        id: existing.id,
        vehicleTypeId: existing.vehicleTypeId,
        vehicleTypeName: existing.vehicleType.name,
        minDays: existing.minDays,
        discountPct: existing.discountPct.toString(),
      },
      changed: false,
    });
  }

  const entityLabel = `${vehicleType.name} · ${nextMinDays}+ days`;

  let tier;
  try {
    tier = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
      // Duplicate-`minDays` check runs against the tier's CURRENT type — the
      // tier being edited is excluded from the comparison. It runs INSIDE the
      // write transaction so two admins editing to the same threshold at the
      // same moment can't both get past a pre-write check.
      const siblings = await tx.discountTier.findMany({
        where: { vehicleTypeId: nextVehicleTypeId },
        select: { id: true, minDays: true },
      });
      const duplicateMinDays = findDuplicateMinDays(siblings, nextMinDays, id);
      if (duplicateMinDays !== null) {
        throw new DuplicateTierError(vehicleType.name, duplicateMinDays);
      }

      const updated = await tx.discountTier.update({
        where: { id },
        data: {
          ...(parsed.data.minDays === undefined ? {} : { minDays: parsed.data.minDays }),
          ...(parsed.data.discountPct === undefined
            ? {}
            : { discountPct: parsed.data.discountPct }),
          ...(parsed.data.vehicleTypeId === undefined
            ? {}
            : { vehicleTypeId: parsed.data.vehicleTypeId }),
        },
      });

      await recordPricingChanges(tx, {
        entity: 'DISCOUNT_TIER',
        entityId: id,
        entityLabel,
        changedById: user.id,
        changes,
      });

      return updated;
    });
  } catch (error) {
    if (error instanceof DuplicateTierError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }

  logger.info(
    {
      tierId: tier.id,
      vehicleTypeId: nextVehicleTypeId,
      minDays: nextMinDays,
      discountPct: nextDiscountPct,
      changedById: user.id,
    },
    'Discount tier updated',
  );

  return NextResponse.json({
    tier: {
      id: tier.id,
      vehicleTypeId: tier.vehicleTypeId,
      vehicleTypeName: vehicleType.name,
      minDays: tier.minDays,
      discountPct: tier.discountPct.toString(),
    },
    changed: true,
  });
};

export const DELETE = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const user = await requireRole('FINANCE_ADMIN', 'GLOBAL_SUPER_ADMIN');
  const logger = getLogger();
  const { id } = await params;

  const existing = await prisma.discountTier.findUnique({
    where: { id },
    include: { vehicleType: { select: { id: true, name: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: 'Discount tier not found' }, { status: 404 });
  }

  const entityLabel = `${existing.vehicleType.name} · ${existing.minDays}+ days`;

  await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.discountTier.delete({ where: { id } });

    await recordPricingChanges(tx, {
      entity: 'DISCOUNT_TIER',
      entityId: id,
      entityLabel,
      changedById: user.id,
      changes: [
        { field: 'minDays', oldValue: String(existing.minDays), newValue: '' },
        { field: 'discountPct', oldValue: existing.discountPct.toString(), newValue: '' },
      ],
    });
  });

  logger.info(
    {
      tierId: id,
      vehicleTypeId: existing.vehicleTypeId,
      vehicleTypeName: existing.vehicleType.name,
      minDays: existing.minDays,
      changedById: user.id,
    },
    'Discount tier deleted',
  );

  return NextResponse.json({ deleted: true, id });
};
