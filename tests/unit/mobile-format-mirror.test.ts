import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The mobile app's money/date formatting must not drift from the web app's.
 *
 * `ghs()` renders a booking's `totalGhs` — which arrives as a Prisma
 * Decimal STRING ("1234.5600") on one screen and as a computed NUMBER
 * (1234.56) on another. If the two apps format that value differently, the
 * customer sees two different prices for the same rental, and a support
 * ticket follows. So the two files must stay byte-identical.
 *
 * WHY A MIRROR AND NOT A SHARED IMPORT. The web file lives at
 * `src/lib/format.ts` — directly in `src/lib/`, a directory Metro does NOT
 * watch (see `mobile/metro.config.js`: only audited subdirectories are
 * watched, because their siblings import Prisma/Redis and cannot be
 * bundled for React Native). An alias to that file therefore cannot resolve
 * at bundle time. The mobile app keeps its own copy and this test is what
 * guarantees the copy is honest.
 *
 * If you change one side, change both — and this test will tell you.
 */

const read = (relativePath: string): string =>
  readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');

const WEB_FORMAT = read('../../src/lib/format.ts');
const MOBILE_FORMAT = read('../../mobile/src/lib/format.ts');

describe('the mobile/web format mirror', () => {
  it('is byte-identical', () => {
    expect(MOBILE_FORMAT).toBe(WEB_FORMAT);
  });

  it('exposes the same exported formatters on both sides', () => {
    const exported = (source: string): string[] =>
      Array.from(source.matchAll(/export const (\w+)/g))
        .map((match) => match[1])
        .sort();

    expect(exported(MOBILE_FORMAT)).toEqual(exported(WEB_FORMAT));
  });
});
