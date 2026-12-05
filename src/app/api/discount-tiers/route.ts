import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { getLogger } from '@/lib/logger';
import {
  diffPricingFields,
  recordPricingChanges,
  type PrismaTransactionClient,
} from '@/lib/pricing/audit';
import { findDuplicateMinDays, validateTierFields } from '@/lib/pricing/tiers';
import { discountTierCreateSchema, discountTierListQuerySchema } from '@/types/vehicle';

/**
 * Multi-day discount tiers — PRD §4/§6.4 ("7+ days" style discounts),
 * TODO-CHECKLIST.md §4. A tier belongs to one VehicleType and says "from N
 * days, take X% off"; `lib/pricing.resolveDiscountPct` picks the highest
 * qualifying `minDays` and `lib/pricing/config.toVehicleRates` loads the
 * list, so editing a tier here changes what new bookings are quoted.
 *
 * ROLE POLICY — matched to the sibling extra-fee configuration
 * (`/api/fee-rules`), which is the closest analogue: a per-vehicle-type
 * configurable pricing figure the business tunes itself.
 *   - Reads: any staff session (a Branch Manager explaining a customer's
 *     quote needs to see which tiers applied).
 *   - Writes: Finance/Billing Admin or Administrator.
 * (Tax rules are deliberately NOT the model here: creating a new statutory
 * levy is an Administrator-only decision because it has a legal dimension
 * — see ../tax-rules/route.ts. A discount threshold has no such dimension,
 * so Finance/Billing Admin may add and edit one.)
 *
 * DUPLICATE `minDays` IS REJECTED. `resolveDiscountPct` resolves ties by
 * picking the highest qualifying `minDays`, so two tiers at the same
 * threshold would leave the applied discount dependent on row order — a
 * silent, row-order-dependent discount is a billing bug, so the API
 * refuses it with a 409 instead of picking one arbitrarily.
 */

/** Thrown inside the write transaction when the threshold is already taken —
 * carried out to the client as a 409 rather than a generic 500. */
class DuplicateTierError extends Error {
  readonly vehicleTypeName: string;
  readonly minDays: number;

  constructor(vehicleTypeName: string, minDays: number) {
    super(`"${vehicleTypeName}" already has a tier for ${minDays}+ days`);
    this.name = 'DuplicateTierError';
    this.vehicleTypeName = vehicleTypeName;
    this.minDays = minDays;
  }
}

export const GET = async (request: NextRequest) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN');

  const parsedQuery = discountTierListQuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsedQuery.success) {
    return NextResponse.json({ error: parsedQuery.error.flatten() }, { status: 400 });
  }
  const { page, pageSize, vehicleTypeId } = parsedQuery.data;

  const where = vehicleTypeId ? { vehicleTypeId } : {};

  const [rows, total] = await Promise.all([
    prisma.discountTier.findMany({
      where,
      // Grouped by vehicle type, then by threshold — the order the admin
      // screen reads them in.
      orderBy: [{ vehicleType: { name: 'asc' } }, { minDays: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { vehicleType: { select: { id: true, name: true } } },
    }),
    prisma.discountTier.count({ where }),
  ]);

  const tiers = rows.map((tier) => ({
    id: tier.id,
    vehicleTypeId: tier.vehicleTypeId,
    vehicleTypeName: tier.vehicleType.name,
    minDays: tier.minDays,
    discountPct: tier.discountPct.toString(),
  }));

  return NextResponse.json({ tiers, total, page, pageSize });
};

export const POST = async (request: NextRequest) => {
  const user = await requireRole('FINANCE_ADMIN', 'ADMIN');
  const logger = getLogger();

  const body = await request.json();
  const parsed = discountTierCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { vehicleTypeId, minDays, discountPct } = parsed.data;

  const fieldProblem = validateTierFields(minDays, discountPct);
  if (fieldProblem) {
    return NextResponse.json({ error: fieldProblem }, { status: 400 });
  }

  const vehicleType = await prisma.vehicleType.findUnique({
    where: { id: vehicleTypeId },
    select: { id: true, name: true },
  });
  if (!vehicleType) {
    return NextResponse.json({ error: 'Vehicle type not found' }, { status: 404 });
  }

  const entityLabel = `${vehicleType.name} · ${minDays}+ days`;

  // The duplicate check runs INSIDE the transaction that writes the tier, so
  // two admins saving the same threshold at the same moment can't both get
  // past a check that happened before either write.
  const tier = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const siblings = await tx.discountTier.findMany({
      where: { vehicleTypeId },
      select: { id: true, minDays: true },
    });
    const duplicateMinDays = findDuplicateMinDays(siblings, minDays);
    if (duplicateMinDays !== null) {
      throw new DuplicateTierError(vehicleType.name, duplicateMinDays);
    }

    const created = await tx.discountTier.create({
      data: { vehicleTypeId, minDays, discountPct },
    });

    await recordPricingChanges(tx, {
      entity: 'DISCOUNT_TIER',
      entityId: created.id,
      entityLabel,
      changedById: user.id,
      changes: diffPricingFields(
        { minDays: '', discountPct: '' },
        { minDays: String(minDays), discountPct: String(discountPct) },
      ),
    });

    return created;
  });

  logger.info(
    {
      tierId: tier.id,
      vehicleTypeId,
      vehicleTypeName: vehicleType.name,
      minDays,
      discountPct,
      changedById: user.id,
    },
    'Discount tier created',
  );

  return NextResponse.json(
    {
      tier: {
        id: tier.id,
        vehicleTypeId: tier.vehicleTypeId,
        vehicleTypeName: vehicleType.name,
        minDays: tier.minDays,
        discountPct: tier.discountPct.toString(),
      },
    },
    { status: 201 },
  );
};
