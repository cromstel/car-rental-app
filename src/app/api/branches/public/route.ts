import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';

/**
 * Public branch list — PRD §6.2. Unauthenticated, for customer search form.
 * Returns active branches with name, address, and GPS code for display.
 */
export const GET = async () => {
  const branches = await prisma.branch.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      city: true,
      address: true,
      ghanaPostGpsCode: true,
      operatingHours: true,
    },
  });

  return NextResponse.json({ branches });
};
