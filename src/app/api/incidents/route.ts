import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { buildPoliceReport, planIncidentResponse } from '@/lib/gps/safety';

/**
 * Incident queue — PRD §6.9. SOS alerts, geofence breaches and theft
 * reports in one list, because they arrive in one stream and a member of
 * staff triaging them does not care which subsystem raised which.
 *
 * Ordering is severity first, then oldest-first *within* a severity. Plain
 * newest-first would bury a twenty-minute-old SOS under a geofence breach
 * that just landed, which is precisely backwards for a queue whose whole
 * job is to surface the thing that has been waiting too long.
 */
const SEVERITY_ORDER = { CRITICAL: 0, HIGH: 1, MEDIUM: 2 } as const;

export const GET = async (request: NextRequest) => {
  const staff = await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const includeResolved = request.nextUrl.searchParams.get('includeResolved') === 'true';

  const incidents = await prisma.incident.findMany({
    where: includeResolved ? {} : { status: 'OPEN' },
    include: {
      vehicle: {
        select: {
          id: true,
          make: true,
          model: true,
          year: true,
          color: true,
          plateNumber: true,
          branchId: true,
          gpsProvider: true,
        },
      },
      booking: {
        select: {
          id: true,
          customer: { select: { fullName: true, phone: true, emergencyContactPhone: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  // Branch scoping, same rule as everywhere else (IMPLEMENT.md §12). An
  // incident with no vehicle attached stays visible to everyone — nobody
  // should be able to lose an alert by it lacking a branch.
  const scoped =
    staff.role === 'STAFF' || staff.role === 'BRANCH_MANAGER'
      ? incidents.filter(
          (incident) => !incident.vehicle || incident.vehicle.branchId === staff.branchId,
        )
      : incidents;

  const enriched = scoped
    .map((incident) => {
      const plan = planIncidentResponse({
        type: incident.type as 'SOS' | 'THEFT' | 'GEOFENCE',
        lat: incident.lat,
        lng: incident.lng,
      });
      return {
        ...incident,
        severity: plan.severity,
        headline: plan.headline,
        policeStep: plan.policeStep,
        emergencyNumber: plan.emergencyNumber,
        ageMinutes: Math.round((Date.now() - incident.createdAt.getTime()) / 60_000),
      };
    })
    .sort(
      (a, b) =>
        SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );

  return NextResponse.json({ incidents: enriched });
};

/**
 * Report a theft — PRD §6.9. Staff-raised, because a theft is a judgement
 * a person makes; the system can suspect one from a geofence breach but
 * must not declare one (GUIDE.md §11).
 */
const reportTheftSchema = z.object({
  vehicleId: z.string().min(1),
  bookingId: z.string().min(1).optional(),
  notes: z.string().max(1000).optional(),
});

export const POST = async (request: NextRequest) => {
  const staff = await requireRole('BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');

  const body = await request.json();
  const parsed = reportTheftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const vehicle = await prisma.vehicle.findUnique({ where: { id: parsed.data.vehicleId } });
  if (!vehicle) {
    return NextResponse.json({ error: 'Vehicle not found' }, { status: 404 });
  }

  // Last known position from the tracking log rather than a live call: a
  // stolen vehicle's tracker is often already gone, and waiting on a
  // vendor timeout while someone is on the phone to the police is the
  // wrong trade.
  const lastFix = await prisma.gPSTrackingLog.findFirst({
    where: { vehicleId: vehicle.id },
    orderBy: { timestamp: 'desc' },
  });

  const incident = await prisma.incident.create({
    data: {
      type: 'THEFT',
      vehicleId: vehicle.id,
      bookingId: parsed.data.bookingId ?? null,
      lat: lastFix?.lat ?? null,
      lng: lastFix?.lng ?? null,
      status: 'OPEN',
      resolutionNotes: parsed.data.notes
        ? `Reported by ${staff.fullName}: ${parsed.data.notes}`
        : `Reported by ${staff.fullName}`,
    },
  });

  return NextResponse.json({
    incident,
    // Handed back immediately so the person reporting has the facts in
    // front of them for the call, rather than reciting a plate from memory.
    policeReport: buildPoliceReport({
      incidentId: incident.id,
      vehicle: {
        make: vehicle.make,
        model: vehicle.model,
        year: vehicle.year,
        colour: vehicle.color,
        plateNumber: vehicle.plateNumber,
        vin: vehicle.vin,
      },
      location: lastFix ? { lat: lastFix.lat, lng: lastFix.lng, at: lastFix.timestamp } : null,
      reportedAt: incident.createdAt,
    }),
  });
};
