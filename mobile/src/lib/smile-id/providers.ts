/**
 * Bare fallback — should never actually load. providers.ios.ts and
 * providers.android.ts are the real implementations; kyc-screen.tsx (the
 * only consumer of this module) is itself excluded from the web build via
 * its own kyc-screen.web.tsx platform sibling, so this file only exists
 * to keep Metro/tsc/ESLint's module resolvers uniformly satisfied without
 * each needing separate platform-extension configuration. If this ever
 * actually executes, something upstream broke the platform exclusion.
 */
export const faceAnalyzer: never = (() => {
  throw new Error(
    'smile-id/providers: no platform-specific analyzer available on this platform',
  );
})();

export const documentAnalyzer: never = faceAnalyzer;
