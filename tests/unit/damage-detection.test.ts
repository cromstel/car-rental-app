import { describe, it, expect } from 'vitest';
import { compareInspectionPhotos } from '@/lib/booking/damage-detection';

describe('Vehicle Damage Detection & AI Photo Comparison', () => {
  it('should confirm matching condition when photos align', () => {
    const pickup = [
      { url: 'front1.jpg', angle: 'FRONT' as const },
      { url: 'back1.jpg', angle: 'BACK' as const },
    ];
    const returnPhotos = [
      { url: 'front2.jpg', angle: 'FRONT' as const },
      { url: 'back2.jpg', angle: 'BACK' as const },
    ];

    const result = compareInspectionPhotos(pickup, returnPhotos);
    expect(result.hasDiscrepancy).toBe(false);
    expect(result.flaggedAngles).toHaveLength(0);
  });

  it('should flag discrepancy when angles differ or new photos indicate issues', () => {
    const pickup = [{ url: 'front1.jpg', angle: 'FRONT' as const }];
    const returnPhotos = [
      { url: 'front2.jpg', angle: 'FRONT' as const },
      { url: 'side1.jpg', angle: 'LEFT' as const },
    ];

    const result = compareInspectionPhotos(pickup, returnPhotos);
    expect(result.hasDiscrepancy).toBe(true);
    expect(result.flaggedAngles).toContain('LEFT');
  });
});
