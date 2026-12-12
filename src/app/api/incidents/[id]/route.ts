import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { buildPoliceReport } from '@/lib/gps/safety';
import { triggerImmobilization } from '@/lib/gps';

/**
 * Act on one incident — PRD §6.9. Three distinct actions, deliberately not
 * collapsed into a generic "update":
 *
 *  - `policeNotified` records that a human made the call. It is a fact
 *    about the world, not a request for the system to make one, and the
 *    wording in the UI says so.
 *  - `immobilize` triggers Cartrack Start Prevent, restricted to Fleet
 *    Manager and Administrator. This stops a car that may be moving.
 *  - `resolve` closes the incident with a note.
 */
const actionSchema = z
  .object({
    policeNotified: z.boolean().optional(),
    immobilize: z.boolean().optional(),
    resolve: z.boolean().optional(),
    notes: z.string().max(1000).optional(),
  })
  .refine((data) => data.policeNotified || data.immobilize || data.resolve, {
    message: 'Specify policeNotified, immobilize or resolve',
  });

export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const incident = await prisma.incident.findUnique({
    where: { id },
    include: { vehicle: true },
  });
  if (!incident) return NextResponse.json({ error: 'Incident not found' }, { status: 404 });

  const policeReport = incident.vehicle
    ? buildPoliceReport({
        incidentId: incident.id,
        vehicle: {
          make: incident.vehicle.make,
          model: incident.vehicle.model,
          year: incident.vehicle.year,
          colour: incident.vehicle.color,
          plateNumber: incident.vehicle.plateNumber,
          vin: incident.vehicle.vin,
        },
        location:
          incident.lat !== null && incident.lng !== null
            ? { lat: incident.lat, lng: incident.lng, at: incident.createdAt }
            : null,
        reportedAt: incident.createdAt,
      })
    : null;

  return NextResponse.json({ incident, policeReport });
};

export const PATCH = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const staff = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json();
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const incident = await prisma.incident.findUnique({ where: { id } });
  if (!incident) return NextResponse.json({ error: 'Incident not found' }, { status: 404 });

  let immobilizationResult: { success: boolean } | { error: string } | null = null;

  if (parsed.data.immobilize) {
    // Re-checked here rather than at the top: the other two actions are
    // open to any staff member, and immobilizing a moving vehicle is not.
    if (staff.role !== 'FLEET_MANAGER' && staff.role !== 'GLOBAL_SUPER_ADMIN') {
      return NextResponse.json(
        { error: 'Only a Fleet Manager or Administrator can immobilize a vehicle.' },
        { status: 403 },
      );
    }
    if (!incident.vehicleId) {
      return NextResponse.json(
        { error: 'This incident has no vehicle attached, so there is nothing to immobilize.' },
        { status: 409 },
      );
    }
    try {
      immobilizationResult = await triggerImmobilization(incident.vehicleId);
    } catch (error) {
      // Reported, not thrown. The rest of the incident update should still
      // apply, and staff need to know the command did NOT land rather than
      // seeing a generic 500 they might read as "probably worked".
      immobilizationResult = {
        error: error instanceof Error ? error.message : 'Immobilization failed',
      };
    }
  }

  const note = parsed.data.notes ? `${staff.fullName}: ${parsed.data.notes}` : null;

  const updated = await prisma.incident.update({
    where: { id },
    data: {
      ...(parsed.data.policeNotified ? { policeNotified: true } : {}),
      ...(parsed.data.resolve ? { status: 'RESOLVED', resolvedAt: new Date() } : {}),
      ...(note
        ? { resolutionNotes: [incident.resolutionNotes, note].filter(Boolean).join('\n') }
        : {}),
    },
  });

  return NextResponse.json({ incident: updated, immobilization: immobilizationResult });
};
