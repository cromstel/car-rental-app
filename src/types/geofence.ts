import { z } from 'zod';

/**
 * Geofence CRUD — PRD §6.8 "geofencing with real-time alerts if a vehicle
 * leaves a permitted area". Shape mirrors the `Geofence` union in
 * src/lib/gps/telemetry.ts (CIRCLE vs POLYGON) and the Prisma model's flat
 * columns (see prisma/schema.prisma's comment on why POLYGON vertices are
 * JSON rather than a scalar list).
 */
export const geofenceKindSchema = z.enum(['CIRCLE', 'POLYGON']);
export type GeofenceKind = z.infer<typeof geofenceKindSchema>;

const coordinateSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
export type CoordinateInput = z.infer<typeof coordinateSchema>;

// Base shape, exported for `.partial()` on PATCH — same convention as
// branchSchema/vehicleSchema. Cross-field requirements (a CIRCLE needs a
// centre + radius, a POLYGON needs vertices) are enforced separately by
// `geofenceSchema` below, not baked into this object, because `.partial()`
// on a refined schema cannot re-relax that refinement for PATCH.
export const geofenceObjectSchema = z.object({
  name: z.string().min(2, 'Enter the geofence name'),
  branchId: z.string().min(1).nullable().default(null),
  kind: geofenceKindSchema,
  centreLat: z.coerce.number().min(-90).max(90).optional(),
  centreLng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().positive().optional(),
  vertices: z.array(coordinateSchema).optional(),
  active: z.boolean().default(true),
});

// Full validation for create: enforces the kind-specific fields the base
// object schema leaves optional.
export const geofenceSchema = geofenceObjectSchema.refine(
  (data) =>
    data.kind === 'CIRCLE'
      ? data.centreLat !== undefined && data.centreLng !== undefined && data.radiusKm !== undefined
      : (data.vertices?.length ?? 0) >= 3,
  {
    message:
      'A circular geofence needs centreLat, centreLng and radiusKm; a polygon geofence needs at least three vertices',
  },
);

export type GeofenceInput = z.infer<typeof geofenceObjectSchema>;
export type GeofenceFormInput = z.input<typeof geofenceObjectSchema>;
