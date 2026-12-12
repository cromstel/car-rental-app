import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { requireRole } from '@/lib/auth/require-staff-session';
import {
  executePickupInspection,
  InspectionNotAllowedError,
} from '@/lib/booking/execute-inspection';

const pickupSchema = z.object({
  mileage: z.number().int().min(0),
  fuelLevel: z.string().min(1),
  // Litres actually in the tank at handover, if staff measured it. The
  // tier is used to derive this when it is omitted — a measurement is
  // always preferred over the estimate.
  fuelLitres: z.number().min(0).optional(),
  // Fuel the branch put in before handing over. Recorded in the fuel
  // ledger so what the company spends on fuel is reportable.
  refuelledLitres: z.number().min(0).optional(),
  refuelledCostGhs: z.number().min(0).optional(),
  notes: z.string().default(''),
  photos: z.array(z.string()).default([]),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const staff = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = pickupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const report = await executePickupInspection({
      bookingId: id,
      ...parsed.data,
      inspectedById: staff.id,
    });
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    if (error instanceof InspectionNotAllowedError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
};
