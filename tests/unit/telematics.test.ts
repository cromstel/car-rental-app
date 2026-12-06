import { describe, it, expect } from 'vitest';
import { detectDrivingEvents, computeDriverSafetyScore } from '@/lib/gps/telematics';

describe('Advanced Telematics & Driver Behavior Scoring', () => {
  it('should detect harsh acceleration and hard braking', () => {
    const baseTime = new Date('2026-11-29T10:00:00Z');
    const fixes = [
      { timestamp: baseTime, lat: 5.6037, lng: -0.187, speedKph: 40 },
      { timestamp: new Date(baseTime.getTime() + 1000), lat: 5.6038, lng: -0.1871, speedKph: 60 }, // +20 km/h in 1s -> harsh accel
      { timestamp: new Date(baseTime.getTime() + 2000), lat: 5.6039, lng: -0.1872, speedKph: 35 }, // -25 km/h in 1s -> hard brake
      { timestamp: new Date(baseTime.getTime() + 3000), lat: 5.604, lng: -0.1873, speedKph: 140 }, // speeding > 130
    ];

    const events = detectDrivingEvents(fixes);
    expect(events.some((e) => e.event === 'HARSH_ACCEL')).toBe(true);
    expect(events.some((e) => e.event === 'HARD_BRAKE')).toBe(true);
    expect(events.some((e) => e.event === 'SPEEDING')).toBe(true);
  });

  it('should compute driver safety score correctly', () => {
    const perfectScore = computeDriverSafetyScore(500, {
      harshAccel: 0,
      hardBrake: 0,
      speeding: 0,
    });
    expect(perfectScore).toBe(100);

    const penalizedScore = computeDriverSafetyScore(100, {
      harshAccel: 5,
      hardBrake: 4,
      speeding: 2,
    });
    expect(penalizedScore).toBeLessThan(100);
    expect(penalizedScore).toBeGreaterThanOrEqual(0);
  });
});
