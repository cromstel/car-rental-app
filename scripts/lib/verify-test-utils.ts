/**
 * Shared test utilities for verification scripts.
 *
 * Provides the `check` and `checkOneOf` helpers used across all
 * `scripts/verify-*.ts` scripts. Extracted to eliminate duplication.
 */

export interface FailureCounter {
  current: number;
}

/**
 * Creates a `check` function that compares actual vs expected using
 * JSON.stringify and logs formatted results, incrementing the provided
 * failure counter on mismatch.
 */
export function createCheck(failures: FailureCounter) {
  return (label: string, actual: unknown, expected: unknown) => {
    const ok = JSON.stringify(actual) === JSON.stringify(expected);
    if (!ok) failures.current += 1;
    console.log(
      `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
    );
  };
}

/**
 * Creates a `checkOneOf` function that verifies actual matches one of
 * the allowed values, logging formatted results and incrementing the
 * provided failure counter on mismatch.
 */
export function createCheckOneOf(failures: FailureCounter) {
  return (label: string, actual: unknown, allowed: unknown[]) => {
    const ok = allowed.some((a) => JSON.stringify(a) === JSON.stringify(actual));
    if (!ok) failures.current += 1;
    console.log(
      `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? ` (${JSON.stringify(actual)})` : ` — expected one of ${JSON.stringify(allowed)}, got ${JSON.stringify(actual)}`}`,
    );
  };
}
