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
  notes: z.string().default(''),
  photos: z.array(z.string()).default([]),
  needsCleaning: z.boolean().default(false),
  fuelShortfallLitres: z.number().min(0).default(0),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const staff = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'ADMIN');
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
