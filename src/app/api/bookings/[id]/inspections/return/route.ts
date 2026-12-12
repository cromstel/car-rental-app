import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { requireRole } from '@/lib/auth/require-staff-session';
import {
  executeReturnInspection,
  InspectionNotAllowedError,
} from '@/lib/booking/execute-inspection';

const returnSchema = z.object({
  mileage: z.number().int().min(0),
  fuelLevel: z.string().min(1),
  // Litres actually in the tank at return, if staff measured it.
  fuelLitres: z.number().min(0).optional(),
  // Fuel the branch put in to bring the tank back up (usually to cover a
  // customer's shortfall). Recorded in the fuel ledger.
  refuelledLitres: z.number().min(0).optional(),
  refuelledCostGhs: z.number().min(0).optional(),
  notes: z.string().default(''),
  photos: z.array(z.string()).default([]),
  needsCleaning: z.boolean().default(false),
  // Staff-entered shortfall. Used ONLY when the pickup→return drop could
  // not be measured — the server derives the real figure from the two
  // handovers whenever both are measurable, and ignores this.
  fuelShortfallLitres: z.number().min(0).default(0),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const staff = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = returnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const outcome = await executeReturnInspection({
      bookingId: id,
      ...parsed.data,
      inspectedById: staff.id,
    });
    return NextResponse.json({ outcome }, { status: 201 });
  } catch (error) {
    if (error instanceof InspectionNotAllowedError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
};
