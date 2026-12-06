module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // No `module-resolver` plugin here on purpose.
    //
    // The import aliases (`@/...`, `@shared/...`) are declared ONCE, in
    // tsconfig.json's `compilerOptions.paths`, and Metro reads them
    // directly via `experiments.tsconfigPaths` (app.json). That is one
    // source of truth instead of two — the previous setup kept the same
    // alias list in babel.config.js AND tsconfig.json, and they had
    // already drifted apart (`@shared/format` and `@shared/loyalty` were
    // in tsconfig but not in babel, so the bundle failed to resolve them).
    //
    // It also drops a dependency: `babel-plugin-module-resolver` v5 uses
    // `glob`'s default export, which was removed in glob v10, so keeping
    // a patched glob meant keeping an unpatched one inside that plugin.
    //
    // `babel-preset-expo` is left to handle what it always has — the
    // Expo/RN transform pipeline — and nothing else.
  };
};
