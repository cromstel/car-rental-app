module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      [
        'module-resolver',
        {
          root: ['./'],
          alias: {
            // Directory alias: src/types is pure Zod schemas, no Prisma
            // coupling anywhere in it (verified — see metro.config.js).
            '@shared/types': '../src/types',

            // Exact-file aliases only, deliberately not directory aliases —
            // src/lib/booking/execute-cancellation.ts, execute-inspection.ts,
            // and src/lib/pricing/audit.ts live in these same directories
            // but import @/lib/db/prisma (better-sqlite3, a native Node
            // module Metro cannot bundle). Aliasing exact files means an
            // accidental import of one of those fails to resolve at bundle
            // time — loud and immediate — instead of quietly working until
            // someone hits the native-module crash in production.
            '@shared/booking/availability': '../src/lib/booking/availability.ts',
            '@shared/booking/cancellation': '../src/lib/booking/cancellation.ts',
            '@shared/booking/eligibility': '../src/lib/booking/eligibility.ts',
            '@shared/booking/inspection': '../src/lib/booking/inspection.ts',
            '@shared/pricing': '../src/lib/pricing/index.ts',
            '@shared/pricing/config': '../src/lib/pricing/config.ts',
            '@shared/tax': '../src/lib/tax/index.ts',
            '@shared/loyalty': '../src/lib/loyalty/index.ts',
            '@shared/holidays': '../src/lib/holidays/ghana.ts',
            '@shared/payments/invoice': '../src/lib/payments/invoice.ts',

            // Ghana's emergency number (112) and the incident vocabulary.
            // Shared rather than re-typed in mobile because "the in-app SOS
            // alert SUPPLEMENTS calling 112, never replaces it" is a hard
            // requirement (PRD §6.9 / IMPLEMENT.md §5) and a second copy of
            // that number is a second thing that can silently drift.
            // safety.ts has zero imports; its siblings in src/lib/gps import
            // Prisma and Redis — see metro.config.js.
            '@shared/gps/safety': '../src/lib/gps/safety.ts',
          },
        },
      ],
    ],
  };
};
