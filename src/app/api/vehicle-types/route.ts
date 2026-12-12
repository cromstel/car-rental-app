import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { vehicleTypeSchema } from '@/types/vehicle';
import { paginationQuerySchema } from '@/types/common';

/**
 * VehicleType CRUD — PRD §6.3 ("VehicleType config: Salon, SUV, extensible
 * to future types"). No enum of allowed types anywhere — a plain table, same
 * "no hardcoded count" principle as Branch (TODO-CHECKLIST.md §2/§3).
 *
 * This model also carries the per-type pricing fields PRD §6.4 describes
 * (`baseDailyRateGhs`, `depositGhs`, weekend/holiday multipliers) — there is
 * no separate "type" vs "pricing" table, so creating/editing a type here is
 * also how §4's "Daily rate per VehicleType" and "Weekend/holiday pricing
 * multipliers" items get set. Discount tiers (§4, 7+ day discounts) are a
 * separate model/endpoint, not covered here.
 */
/**
 * PUBLIC — same reasoning as `GET /api/branches`: the public /search page's
 * vehicle-type picker reads this, and while it was `requireRole`-gated it
 * 307'd every non-staff visitor to /admin/login. Type names and published
 * rates are exactly what a customer needs to choose a vehicle; POST/PATCH
 * stay Fleet Manager/Admin-only.
 */
export const GET = async (request: NextRequest) => {
  const { page, pageSize } = paginationQuerySchema.parse(
    Object.fromEntries(request.nextUrl.searchParams),
  );

  const [vehicleTypes, total] = await Promise.all([
    prisma.vehicleType.findMany({
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { discountTiers: true },
    }),
    prisma.vehicleType.count(),
  ]);

  return NextResponse.json({ vehicleTypes, total, page, pageSize });
};

export const POST = async (request: NextRequest) => {
  // Fleet configuration is a Fleet Manager/Admin action (PRD §6.3, GUIDE.md §4).
  await requireRole('FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  const body = await request.json();
  const parsed = vehicleTypeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.vehicleType.findUnique({ where: { name: parsed.data.name } });
  if (existing) {
    return NextResponse.json({ error: `"${parsed.data.name}" already exists` }, { status: 409 });
  }

  const vehicleType = await prisma.vehicleType.create({ data: parsed.data });
  return NextResponse.json({ vehicleType }, { status: 201 });
};
