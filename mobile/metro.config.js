const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Narrow, explicit list of shared directories from the web app — NOT the
// whole repo root. Each of these five directories has been individually
// audited to contain only files free of Prisma/Node-native imports (see
// babel.config.js's exact-file aliases for the per-file boundary). Do not
// widen this list without re-auditing every file in the added directory
// the same way — `src/lib/booking/execute-*.ts` and `src/lib/pricing/audit.ts`
// live in these same directories but import `@/lib/db/prisma`
// (better-sqlite3, a native Node module Metro cannot bundle for RN).
config.watchFolders = [
  path.resolve(__dirname, '../src/types'),
  path.resolve(__dirname, '../src/lib/booking'),
  path.resolve(__dirname, '../src/lib/pricing'),
  path.resolve(__dirname, '../src/lib/tax'),
  path.resolve(__dirname, '../src/lib/holidays'),
  path.resolve(__dirname, '../src/lib/payments'),
];

// Also check the web app's root node_modules for bare-specifier imports
// inside the shared files above (currently just `zod`, imported throughout
// src/types). Verified empirically: Metro's cross-directory resolution for
// a watched-but-external file was unreliable relying on this alone, so
// `zod` is ALSO installed directly in mobile/package.json as the primary,
// reliable path — this stays as a defensive fallback for any other bare
// import a future shared file might add without that install step.
config.resolver.nodeModulesPaths = [
  path.resolve(__dirname, 'node_modules'),
  path.resolve(__dirname, '../node_modules'),
];

module.exports = config;
