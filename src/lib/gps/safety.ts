/**
 * Emergency response — SOS, theft and geofence incidents. PRD §6.9.
 *
 * Pure / framework-free, so the rules that decide who gets woken up when
 * someone presses a panic button are unit-tested rather than
 * hand-reviewed. The API route does the writing and the sending; this
 * decides what should happen.
 *
 * **The one rule that is not negotiable.** Ghana's emergency number is
 * **112**, and the in-app alert SUPPLEMENTS calling it — it never replaces
 * it. IMPLEMENT.md §5 states this as a hard requirement and PRD §6.9
 * repeats it. Every SOS response this module produces carries
 * `emergencyNumber` and `callFirst: true`, and there is a test asserting
 * that no code path can produce an SOS response without them. A panic
 * screen that implies help is already coming, when all that has happened
 * is a row in a database and an SMS to a branch that closed at 6pm, is the
 * most dangerous thing this application could do.
 */

/** Ghana's national emergency number — police, fire and ambulance. */
export const GHANA_EMERGENCY_NUMBER = '112';

/** Ghana Police Service national call centre, for the theft workflow. */
export const GHANA_POLICE_SERVICE_NUMBER = '191';

export type IncidentType = 'SOS' | 'THEFT' | 'GEOFENCE';

export type IncidentSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM';

export type NotifyTarget =
  'CUSTOMER' | 'EMERGENCY_CONTACT' | 'BRANCH_STAFF' | 'ADMIN' | 'FLEET_MANAGER';

export type IncidentContext = {
  type: IncidentType;
  /** Present for SOS and most theft reports; a geofence breach may not
   * have an active rental behind it. */
  bookingId?: string | null;
  vehicleId?: string | null;
  lat?: number | null;
  lng?: number | null;
  /** Whether the customer has an emergency contact on file (PRD §6.1). */
  hasEmergencyContact?: boolean;
};

export type IncidentPlan = {
  type: IncidentType;
  severity: IncidentSeverity;
  notify: NotifyTarget[];
  /** Shown to the person who raised it, or to staff for a THEFT/GEOFENCE. */
  headline: string;
  /** Always set for SOS. Null for incident types with no human in danger. */
  emergencyNumber: string | null;
  /** True when the user must be told to phone, not just wait. */
  callFirst: boolean;
  /** Whether the workflow includes a Ghana Police Service step (PRD §6.9). */
  policeStep: boolean;
  /** Whether a location was captured — an SOS without one still counts. */
  hasLocation: boolean;
};

/**
 * Decide the response to an incident.
 *
 * An SOS is always CRITICAL, even without a location. A customer whose
 * phone cannot get a GPS fix — in a basement car park, or with location
 * permission denied — is not less in danger, and downgrading their alert
 * because of a missing coordinate would be exactly backwards.
 */
export const planIncidentResponse = (context: IncidentContext): IncidentPlan => {
  const hasLocation =
    typeof context.lat === 'number' &&
    typeof context.lng === 'number' &&
    Number.isFinite(context.lat) &&
    Number.isFinite(context.lng);

  if (context.type === 'SOS') {
    const notify: NotifyTarget[] = ['BRANCH_STAFF', 'ADMIN'];
    // PRD §6.9: the emergency contact is alerted alongside staff. Only
    // when one is actually on file — a promise to contact somebody who
    // does not exist is worse than saying nobody will be called.
    if (context.hasEmergencyContact) notify.push('EMERGENCY_CONTACT');

    return {
      type: 'SOS',
      severity: 'CRITICAL',
      notify,
      headline: hasLocation
        ? 'Emergency alert sent with your live location.'
        : 'Emergency alert sent. Your location could not be determined — tell the operator where you are.',
      emergencyNumber: GHANA_EMERGENCY_NUMBER,
      callFirst: true,
      policeStep: false,
      hasLocation,
    };
  }

  if (context.type === 'THEFT') {
    return {
      type: 'THEFT',
      severity: 'CRITICAL',
      notify: ['ADMIN', 'FLEET_MANAGER', 'BRANCH_STAFF'],
      headline: hasLocation
        ? 'Theft reported — last known location captured.'
        : 'Theft reported — no recent GPS fix for this vehicle.',
      // A stolen vehicle is a police matter, but nobody is necessarily in
      // danger, so this is the Police Service line rather than 112.
      emergencyNumber: GHANA_POLICE_SERVICE_NUMBER,
      callFirst: false,
      policeStep: true,
      hasLocation,
    };
  }

  return {
    type: 'GEOFENCE',
    severity: 'HIGH',
    notify: ['FLEET_MANAGER', 'BRANCH_STAFF'],
    headline: 'A vehicle has left its permitted operating area.',
    emergencyNumber: null,
    callFirst: false,
    // A breach is not by itself a theft. Escalating every one to the
    // police would burn CIT's credibility with them for the cases that
    // are real — staff confirm first (GUIDE.md §11).
    policeStep: false,
    hasLocation,
  };
};

export type PoliceReport = {
  /** Reference staff read out on the phone. */
  reference: string;
  vehicleDescription: string;
  plateNumber: string;
  lastKnownLocation: string;
  reportedAt: string;
  contactNumber: string;
};

/**
 * Build the details staff will read to the Ghana Police Service — PRD §6.9.
 *
 * Assembled here rather than typed into a phone call from memory: the
 * plate, the VIN and the last known coordinates are exactly the facts
 * that get garbled under pressure, and a wrong plate number sends a patrol
 * after the wrong car.
 */
export const buildPoliceReport = ({
  incidentId,
  vehicle,
  location,
  reportedAt,
}: {
  incidentId: string;
  vehicle: {
    make: string;
    model: string;
    year: number;
    colour?: string | null;
    plateNumber: string;
    vin: string;
  };
  location: { lat: number; lng: number; at: Date } | null;
  reportedAt: Date;
}): PoliceReport => ({
  // Short and readable aloud — a cuid is not something to dictate over a
  // phone line.
  reference: `CIT-${incidentId.slice(-8).toUpperCase()}`,
  vehicleDescription: [vehicle.colour, vehicle.year, vehicle.make, vehicle.model]
    .filter(Boolean)
    .join(' '),
  plateNumber: vehicle.plateNumber,
  lastKnownLocation: location
    ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)} (fix taken ${location.at.toISOString()})`
    : 'No GPS fix available — vehicle tracker offline or removed',
  reportedAt: reportedAt.toISOString(),
  contactNumber: GHANA_POLICE_SERVICE_NUMBER,
});

/**
 * Guard against SOS spam without ever blocking a real one.
 *
 * A stuck button or a panicking passenger pressing repeatedly should not
 * create fifty incidents and fifty SMS messages. But the failure mode of
 * being too strict here is catastrophic, so the rule only ever *merges*
 * a repeat press into the still-open incident — it never refuses the
 * alert, and it always still tells the caller to phone 112.
 */
export const SOS_DEDUPE_WINDOW_MINUTES = 5;

export const shouldMergeIntoOpenSos = (
  openIncident: { type: string; status: string; createdAt: Date } | null,
  now: Date = new Date(),
): boolean => {
  if (!openIncident) return false;
  if (openIncident.type !== 'SOS' || openIncident.status !== 'OPEN') return false;
  const ageMinutes = (now.getTime() - openIncident.createdAt.getTime()) / 60_000;
  return ageMinutes >= 0 && ageMinutes <= SOS_DEDUPE_WINDOW_MINUTES;
};
