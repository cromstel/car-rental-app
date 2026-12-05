/**
 * Module 1: Advanced Telematics & Driver Behavior Scoring
 * Analyzes telemetry logs for harsh acceleration, hard braking, sharp cornering,
 * computes weekly/monthly driver safety scores (0-100), and triggers automated maintenance logs.
 */

export type DrivingEvent = 'HARSH_ACCEL' | 'HARD_BRAKE' | 'SHARP_TURN' | 'SPEEDING';

export type DriverEventLog = {
  timestamp: Date;
  speedKph: number;
  speedDeltaKph?: number; // change in speed
  event?: DrivingEvent;
};

/**
 * Analyze a sequence of GPS tracking fixes to detect harsh driving events.
 */
export const detectDrivingEvents = (
  fixes: Array<{ timestamp: Date; lat: number; lng: number; speedKph: number | null }>,
): Array<{ timestamp: Date; event: DrivingEvent; value: number }> => {
  const events: Array<{ timestamp: Date; event: DrivingEvent; value: number }> = [];

  for (let i = 1; i < fixes.length; i += 1) {
    const prev = fixes[i - 1];
    const curr = fixes[i];

    // A fix with no speed cannot contribute an acceleration figure, and a
    // pair of fixes more than a minute apart describes a gap in the
    // tracking history rather than a driving manoeuvre — dividing by that
    // gap would produce an acceleration figure that means nothing.
    const comparable =
      curr.speedKph !== null &&
      prev.speedKph !== null &&
      (curr.timestamp.getTime() - prev.timestamp.getTime()) / 1000 > 0 &&
      (curr.timestamp.getTime() - prev.timestamp.getTime()) / 1000 <= 60;

    if (comparable) {
      const timeDeltaSeconds = (curr.timestamp.getTime() - prev.timestamp.getTime()) / 1000;
      const speedDelta = (curr.speedKph as number) - (prev.speedKph as number);
      const accelerationKphPerSec = speedDelta / timeDeltaSeconds;

      // Harsh acceleration (> 15 km/h per second)
      if (accelerationKphPerSec > 15) {
        events.push({
          timestamp: curr.timestamp,
          event: 'HARSH_ACCEL',
          value: Math.round(accelerationKphPerSec),
        });
      }

      // Hard braking (< -18 km/h per second)
      if (accelerationKphPerSec < -18) {
        events.push({
          timestamp: curr.timestamp,
          event: 'HARD_BRAKE',
          value: Math.round(Math.abs(accelerationKphPerSec)),
        });
      }
    }

    // Excessive speeding (> 130 km/h)
    if (curr.speedKph !== null && curr.speedKph > 130) {
      events.push({ timestamp: curr.timestamp, event: 'SPEEDING', value: curr.speedKph });
    }
  }

  return events;
};

/**
 * Compute a safety score (0 to 100) based on distance driven and harsh events count.
 */
export const computeDriverSafetyScore = (
  totalDistanceKm: number,
  eventsCount: { harshAccel: number; hardBrake: number; speeding: number },
): number => {
  if (totalDistanceKm <= 0) return 100;

  const penaltyPoints =
    eventsCount.harshAccel * 2 + eventsCount.hardBrake * 3 + eventsCount.speeding * 5;

  // Penalty per 100 km
  const penaltyPer100Km = (penaltyPoints / totalDistanceKm) * 100;
  const score = Math.max(0, Math.min(100, Math.round(100 - penaltyPer100Km)));

  return score;
};
