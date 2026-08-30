import { describe, expect, it } from 'vitest';
import {
  buildPoliceReport,
  planIncidentResponse,
  shouldMergeIntoOpenSos,
  GHANA_EMERGENCY_NUMBER,
  GHANA_POLICE_SERVICE_NUMBER,
  SOS_DEDUPE_WINDOW_MINUTES,
  type IncidentType,
} from '@/lib/gps/safety';

const at = (iso: string) => new Date(iso);
const ACCRA = { lat: 5.6037, lng: -0.187 };

describe('the 112 requirement — IMPLEMENT.md §5, PRD §6.9', () => {
  it('shows Ghana emergency number 112 on every SOS', () => {
    expect(planIncidentResponse({ type: 'SOS', ...ACCRA }).emergencyNumber).toBe('112');
    expect(GHANA_EMERGENCY_NUMBER).toBe('112');
  });

  it('tells the customer to CALL, never implying the app alone summons help', () => {
    // The in-app alert supplements 112; it never replaces it. A panic
    // screen that implies help is already coming, when all that happened
    // is a database row and an SMS to a branch that shut at 6pm, is the
    // most dangerous thing this application could do.
    expect(planIncidentResponse({ type: 'SOS', ...ACCRA }).callFirst).toBe(true);
  });

  it('carries 112 and callFirst on EVERY SOS path, whatever the inputs', () => {
    // The load-bearing test of this module. No combination of missing
    // location, missing booking or missing emergency contact may produce
    // an SOS response without the number.
    ([true, false] as const).forEach((hasEmergencyContact) =>
      [ACCRA, { lat: null, lng: null }, { lat: NaN, lng: 0 }].forEach((location) =>
        [undefined, null, 'bk_1'].forEach((bookingId) => {
          const plan = planIncidentResponse({
            type: 'SOS',
            hasEmergencyContact,
            bookingId,
            ...location,
          });
          expect(plan.emergencyNumber).toBe('112');
          expect(plan.callFirst).toBe(true);
          expect(plan.severity).toBe('CRITICAL');
        }),
      ),
    );
  });

  it('stays CRITICAL when no location could be captured', () => {
    // A customer in a basement car park, or with location permission
    // denied, is not in less danger. Downgrading on a missing coordinate
    // would be exactly backwards.
    const plan = planIncidentResponse({ type: 'SOS', lat: null, lng: null });
    expect(plan.severity).toBe('CRITICAL');
    expect(plan.hasLocation).toBe(false);
    // …and says so plainly, so the customer knows to describe where they are.
    expect(plan.headline.toLowerCase()).toContain('location could not be determined');
  });
});

describe('planIncidentResponse — who gets told', () => {
  it('alerts staff and admin on an SOS', () => {
    const plan = planIncidentResponse({ type: 'SOS', ...ACCRA });
    expect(plan.notify).toContain('BRANCH_STAFF');
    expect(plan.notify).toContain('ADMIN');
  });

  it('alerts the emergency contact when one is on file — PRD §6.9', () => {
    expect(
      planIncidentResponse({ type: 'SOS', ...ACCRA, hasEmergencyContact: true }).notify,
    ).toContain('EMERGENCY_CONTACT');
  });

  it('does NOT promise to contact someone who is not on file', () => {
    // Saying "we have alerted your emergency contact" when the field is
    // blank is worse than saying nobody will be called.
    expect(
      planIncidentResponse({ type: 'SOS', ...ACCRA, hasEmergencyContact: false }).notify,
    ).not.toContain('EMERGENCY_CONTACT');
  });

  it('routes a theft to fleet and admin with a police step', () => {
    const plan = planIncidentResponse({ type: 'THEFT', ...ACCRA });
    expect(plan.policeStep).toBe(true);
    expect(plan.emergencyNumber).toBe(GHANA_POLICE_SERVICE_NUMBER);
    expect(plan.notify).toContain('FLEET_MANAGER');
  });

  it('does NOT auto-escalate a geofence breach to the police', () => {
    // A breach is not by itself a theft. Escalating every one would burn
    // CIT's credibility with the police for the cases that are real —
    // staff confirm first (GUIDE.md §11).
    const plan = planIncidentResponse({ type: 'GEOFENCE', ...ACCRA });
    expect(plan.policeStep).toBe(false);
    expect(plan.severity).toBe('HIGH');
    expect(plan.emergencyNumber).toBeNull();
  });

  it('never leaves a geofence or theft incident without someone to act on it', () => {
    (['SOS', 'THEFT', 'GEOFENCE'] as IncidentType[]).forEach((type) => {
      expect(planIncidentResponse({ type, ...ACCRA }).notify.length).toBeGreaterThan(0);
    });
  });

  it('gives every incident type a headline a human can act on', () => {
    (['SOS', 'THEFT', 'GEOFENCE'] as IncidentType[]).forEach((type) => {
      expect(planIncidentResponse({ type, ...ACCRA }).headline.length).toBeGreaterThan(15);
    });
  });
});

describe('buildPoliceReport — PRD §6.9', () => {
  const vehicle = {
    make: 'Toyota',
    model: 'Land Cruiser',
    year: 2024,
    colour: 'White',
    plateNumber: 'GT-4821-24',
    vin: 'JTEBU29J1K5123456',
  };

  it('produces a reference short enough to read down a phone line', () => {
    const report = buildPoliceReport({
      incidentId: 'cmtei6l6e00005n7d4cjixrgx',
      vehicle,
      location: { ...ACCRA, at: at('2026-09-01T14:00:00Z') },
      reportedAt: at('2026-09-01T14:05:00Z'),
    });
    // A cuid is not something to dictate under pressure.
    expect(report.reference).toBe('CIT-4CJIXRGX');
    expect(report.reference.length).toBeLessThan(16);
  });

  it('carries the exact facts that get garbled under pressure', () => {
    const report = buildPoliceReport({
      incidentId: 'abc12345678',
      vehicle,
      location: { ...ACCRA, at: at('2026-09-01T14:00:00Z') },
      reportedAt: at('2026-09-01T14:05:00Z'),
    });
    expect(report.plateNumber).toBe('GT-4821-24');
    expect(report.vehicleDescription).toBe('White 2024 Toyota Land Cruiser');
    expect(report.lastKnownLocation).toContain('5.60370');
    expect(report.contactNumber).toBe(GHANA_POLICE_SERVICE_NUMBER);
  });

  it('says plainly when there is no GPS fix rather than showing 0, 0', () => {
    // A tracker that has been ripped out reports nothing. Rendering that
    // as coordinates would send a patrol to the Gulf of Guinea.
    const report = buildPoliceReport({
      incidentId: 'abc12345678',
      vehicle,
      location: null,
      reportedAt: at('2026-09-01T14:05:00Z'),
    });
    expect(report.lastKnownLocation).toContain('No GPS fix');
    expect(report.lastKnownLocation).not.toContain('0.00000');
  });

  it('copes with a vehicle whose colour was never recorded', () => {
    const report = buildPoliceReport({
      incidentId: 'abc12345678',
      vehicle: { ...vehicle, colour: null },
      location: null,
      reportedAt: at('2026-09-01T14:05:00Z'),
    });
    expect(report.vehicleDescription).toBe('2024 Toyota Land Cruiser');
  });
});

describe('shouldMergeIntoOpenSos', () => {
  const NOW = at('2026-09-01T14:10:00Z');
  const sos = (iso: string, status = 'OPEN') => ({ type: 'SOS', status, createdAt: at(iso) });

  it('merges a repeat press within the window', () => {
    // A stuck button or a panicking passenger pressing repeatedly should
    // not create fifty incidents and fifty SMS messages.
    expect(shouldMergeIntoOpenSos(sos('2026-09-01T14:08:00Z'), NOW)).toBe(true);
  });

  it('starts a fresh incident once the window has passed', () => {
    expect(shouldMergeIntoOpenSos(sos('2026-09-01T14:00:00Z'), NOW)).toBe(false);
    expect(SOS_DEDUPE_WINDOW_MINUTES).toBe(5);
  });

  it('never merges into a resolved incident', () => {
    // A second emergency after the first was closed is a second emergency.
    expect(shouldMergeIntoOpenSos(sos('2026-09-01T14:08:00Z', 'RESOLVED'), NOW)).toBe(false);
  });

  it('never merges into a different incident type', () => {
    expect(
      shouldMergeIntoOpenSos(
        { type: 'GEOFENCE', status: 'OPEN', createdAt: at('2026-09-01T14:08:00Z') },
        NOW,
      ),
    ).toBe(false);
  });

  it('does not merge when there is nothing open', () => {
    expect(shouldMergeIntoOpenSos(null, NOW)).toBe(false);
  });

  it('ignores a clock-skewed future timestamp rather than merging blindly', () => {
    expect(shouldMergeIntoOpenSos(sos('2026-09-01T14:20:00Z'), NOW)).toBe(false);
  });
});
