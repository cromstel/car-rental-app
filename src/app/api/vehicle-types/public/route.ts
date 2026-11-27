import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';

/**
 * Public vehicle type list — PRD §6.3. Unauthenticated, for customer search form.
 * Returns active vehicle types with pricing for display.
 */
export const GET = async () => {
  const vehicleTypes = await prisma.vehicleType.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      baseDailyRateGhs: true,
      depositGhs: true,
      weekendMultiplier: true,
      holidayMultiplier: true,
      discountTiers: { select: { minDays: true, discountPct: true } },
    },
  });

  return NextResponse.json({ vehicleTypes });
};
