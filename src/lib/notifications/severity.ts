/**
 * How severe a fleet incident is, as a grade the staff alert carries.
 *
 * Deliberately a separate, dependency-free module: `events.ts` pulls in
 * Prisma, the dispatcher and the providers, so importing it from a unit
 * test means standing up the whole stack to assert on a pure function.
 * The same split the project already uses elsewhere — pure decision in
 * `lib/gps/telemetry.ts`, database shell in `lib/gps/ingest.ts`; pure
 * inspection rules in `lib/booking/inspection.ts`, database shell in
 * `lib/booking/execute-inspection.ts`.
 */

export type BreachSeverity = 'HIGH' | 'MEDIUM' | 'LOW';

/**
 * How far outside its permitted area a vehicle was, as an alert grade.
 *
 * `Incident` has no severity column (prisma/schema.prisma), so severity
 * exists only as free-form template data — which makes it the first
 * thing staff read on the alert and therefore the first thing worth
 * making meaningful.
 *
 * **These bands are engineering defaults, not PRD rules.** PRD §6.9
 * requires real-time alerts when a vehicle leaves a permitted area; it
 * does not say how far out counts as critical. The bands below are
 * chosen so that a vehicle drifting just past the boundary (GPS
 * jitter, a wrong turn, a road that runs close to the fence line) does
 * not read the same as one that has been driven a long way out — but
 * operations should confirm them against the actual fleet and the
 * fences CIT actually uses before this goes live.
 *
 * With no distance available (the provider could not compute one), the
 * grade is `HIGH` rather than a lower band: an unquantified breach is
 * not evidence of a small breach, and the safe default for an alert is
 * the one that gets looked at.
 */
export const gradeBreachSeverity = (breachDistanceKm?: number | null): BreachSeverity => {
  if (breachDistanceKm === null || breachDistanceKm === undefined) return 'HIGH';
  if (breachDistanceKm >= 10) return 'HIGH';
  if (breachDistanceKm >= 1) return 'MEDIUM';
  return 'LOW';
};
