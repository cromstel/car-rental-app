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
  fixes: Array<{ timestamp: Date; lat: number; lng: number; speedKph: number | null }>
): Array<{ timestamp: Date; event: DrivingEvent; value: number }> => {
  const events: Array<{ timestamp: Date; event: DrivingEvent; value: number }> = [];

  for (let i = 1; i < fixes.length; i++) {
    const prev = fixes[i - 1];
    const curr = fixes[i];

    if (curr.speedKph === null || prev.speedKph === null) continue;

    const timeDeltaSeconds = (curr.timestamp.getTime() - prev.timestamp.getTime()) / 1000;
    if (timeDeltaSeconds <= 0 || timeDeltaSeconds > 60) continue; // ignore gaps

    const speedDelta = curr.speedKph - prev.speedKph;
    const accelerationKphPerSec = speedDelta / timeDeltaSeconds;

    // Harsh acceleration (> 15 km/h per second)
    if (accelerationKphPerSec > 15) {
      events.push({ timestamp: curr.timestamp, event: 'HARSH_ACCEL', value: Math.round(accelerationKphPerSec) });
    }

    // Hard braking (< -18 km/h per second)
    if (accelerationKphPerSec < -18) {
      events.push({ timestamp: curr.timestamp, event: 'HARD_BRAKE', value: Math.round(Math.abs(accelerationKphPerSec)) });
    }

    // Excessive speeding (> 130 km/h)
    if (curr.speedKph > 130) {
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
  eventsCount: { harshAccel: number; hardBrake: number; speeding: number }
): number => {
  if (totalDistanceKm <= 0) return 100;

  const penaltyPoints =
    eventsCount.harshAccel * 2 +
    eventsCount.hardBrake * 3 +
    eventsCount.speeding * 5;

  // Penalty per 100 km
  const penaltyPer100Km = (penaltyPoints / totalDistanceKm) * 100;
  const score = Math.max(0, Math.min(100, Math.round(100 - penaltyPer100Km)));

  return score;
};
