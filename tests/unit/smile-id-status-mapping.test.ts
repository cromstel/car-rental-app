import { describe, expect, it } from 'vitest';
import { mapSmileIdResultToStatus } from '@/lib/smile-id';

/**
 * mapSmileIdResultToStatus — the shared status-mapping logic both the web
 * and mobile Smile ID integrations depend on via the same webhook route.
 * Covers the real webhook status vocabulary (clear | attention | block |
 * error | processing), confirmed against Smile ID's own docs — not the
 * two-value guess ("clear" vs everything else) this function started as.
 */
describe('mapSmileIdResultToStatus', () => {
  it('maps "clear" with no fraud flag to VERIFIED', () => {
    expect(mapSmileIdResultToStatus({ status: 'clear' })).toBe('VERIFIED');
  });

  it('maps "block" to REJECTED', () => {
    expect(mapSmileIdResultToStatus({ status: 'block' })).toBe('REJECTED');
  });

  it('maps "attention" to PENDING (routes to staff manual review)', () => {
    expect(mapSmileIdResultToStatus({ status: 'attention' })).toBe('PENDING');
  });

  it('maps "error" to PENDING', () => {
    expect(mapSmileIdResultToStatus({ status: 'error' })).toBe('PENDING');
  });

  it('maps "processing" to PENDING (should never be terminal, but defensive)', () => {
    expect(mapSmileIdResultToStatus({ status: 'processing' })).toBe('PENDING');
  });

  it('maps an unrecognized/missing status to PENDING', () => {
    expect(mapSmileIdResultToStatus({ status: 'something-new' })).toBe('PENDING');
    expect(mapSmileIdResultToStatus({})).toBe('PENDING');
  });

  it('forces PENDING when the fraud flag is set, even on an otherwise-clear result', () => {
    expect(mapSmileIdResultToStatus({ status: 'clear', fraud: true })).toBe('PENDING');
  });
});
