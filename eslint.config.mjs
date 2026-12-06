import { defineConfig, globalIgnores } from 'eslint/config';
import { FlatCompat } from '@eslint/eslintrc';
import js from '@eslint/js';
import tsEslintPlugin from '@typescript-eslint/eslint-plugin';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettierConfig from 'eslint-config-prettier';
import prettierPlugin from 'eslint-plugin-prettier';

// Airbnb's shareable configs still ship in the legacy eslintrc format (no
// stable flat-config release yet). FlatCompat is the ESLint-team-provided
// bridge for exactly this situation, so we load Airbnb's rule sets through
// it rather than dropping Airbnb or hand-rolling an equivalent rule list.
const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
  recommendedConfig: js.configs.recommended,
});

const rawAirbnbConfigs = compat.extends('airbnb', 'airbnb-typescript', 'airbnb/hooks');

// `eslint-config-airbnb-typescript@18` targets `@typescript-eslint@^7` (its
// declared peer dep) but this project installs the latest `@typescript-
// eslint@8`, which removed a batch of stylistic/formatting rules outright
// (moved to the separate `@stylistic` packages, e.g. `lines-between-class-
// members`, `quotes`, `indent`, `comma-dangle`, `semi`). Airbnb's config
// still references the old names, which makes ESLint 9's flat config throw
// "Could not find <rule> in plugin" at startup rather than just warning.
// Prettier (`eslint-config-prettier`, loaded below) is this project's actual
// formatting authority anyway, so rather than pin back to a stale
// `@typescript-eslint@7` we drop any `@typescript-eslint/*` rule key Airbnb
// sets that the installed v8 plugin doesn't recognize — Airbnb's
// non-stylistic TS rules (the ones that still exist) are untouched.
const validTsEslintRules = new Set(Object.keys(tsEslintPlugin.rules));
const dropUnknownTsRules = (configs) =>
  configs.map((config) => {
    if (!config.rules) return config;
    const rules = Object.fromEntries(
      Object.entries(config.rules).filter(([ruleId]) => {
        if (!ruleId.startsWith('@typescript-eslint/')) return true;
        return validTsEslintRules.has(ruleId.slice('@typescript-eslint/'.length));
      }),
    );
    return { ...config, rules };
  });
// `airbnb-typescript`'s own config block sets `@typescript-eslint/parser`
// as the parser and enables several type-aware rules (e.g. `dot-notation`)
// with no `files` restriction of its own — fine in a TS-only project, but
// this repo also lints plain `.mjs` config files (eslint.config.mjs,
// postcss.config.mjs, scripts/sync-prisma-schemas.mjs), and a type-aware
// rule throws immediately on a file with no `parserOptions.project`
// covering it. Scope any such block to TS files only; everything else in
// Airbnb's config (plain JS rules, no parser override) still applies
// project-wide as intended.
const airbnbConfigs = dropUnknownTsRules(rawAirbnbConfigs).map((config) => {
  if (config.languageOptions?.parser && !config.files) {
    return {
      ...config,
      files: ['src/**/*.ts', 'src/**/*.tsx', '*.config.ts', '*.config.mjs', 'next.config.ts'],
    };
  }
  return config;
});

// Airbnb's compat configs and eslint-config-next's flat presets each bundle
// their own copy of several plugins (jsx-a11y, react, react-hooks, import,
// @typescript-eslint). ESLint 9's flat config throws "Cannot redefine
// plugin" only when two config objects whose `files` can both match the
// same file register the same plugin *name* pointing at two genuinely
// different object instances — not merely because the name repeats. Some
// of these (jsx-a11y, react, react-hooks) really are separate installs
// bundled by each config author; others (@typescript-eslint, since npm
// deduped it to one shared copy on disk — confirmed via `npm ls`) resolve
// to the exact same object no matter which config imports it, so
// re-registering it causes no conflict at all.
//
// Dedupe by object identity rather than by file scope (an earlier version
// of this keyed off `files`, which broke the moment two configs disagreed
// on how broadly they scoped the same plugin — see git history if curious).
// First registration of a name wins and is kept; a later registration is
// kept only if it's the identical object, otherwise dropped. Next's *rules*
// for a dropped plugin still apply — they resolve against the instance
// Airbnb (or an earlier Next config) already registered.
const registeredPluginObjects = new Map();
const seedRegisteredPlugins = (configs) => {
  configs.forEach((config) => {
    if (!config.plugins) return;
    Object.entries(config.plugins).forEach(([name, plugin]) => {
      if (!registeredPluginObjects.has(name)) registeredPluginObjects.set(name, plugin);
    });
  });
};
seedRegisteredPlugins(airbnbConfigs);
const dedupePlugins = (configs) =>
  configs.map((config) => {
    if (!config.plugins) return config;
    const entries = Object.entries(config.plugins).filter(([name, plugin]) => {
      const existing = registeredPluginObjects.get(name);
      if (existing === undefined) {
        registeredPluginObjects.set(name, plugin);
        return true;
      }
      return existing === plugin;
    });
    return { ...config, plugins: Object.fromEntries(entries) };
  });

const eslintConfig = defineConfig([
  ...airbnbConfigs,
  ...dedupePlugins(nextVitals),
  ...dedupePlugins(nextTs),
  {
    // Scoped to TypeScript files in the tsconfig project — tsconfig.json's
    // `include` covers src/ and config files but NOT scripts/, tests/, mobile/
    // so we must restrict type-aware linting to those same files to avoid
    // "file not found in any project" parsing errors.
    // Note: .mjs files (eslint.config.mjs, postcss.config.mjs) are excluded
    // from the project, so they get JS-only linting (no type-aware rules).
    files: ['src/**/*.ts', 'src/**/*.tsx', '*.config.ts', 'next.config.ts'],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
      },
    },
    plugins: {
      prettier: prettierPlugin,
    },
    rules: {
      'prettier/prettier': 'warn',
      // Next.js App Router uses named exports for pages/layouts/route
      // handlers by convention (the framework looks up the export name),
      // so we scope Airbnb's no-default-export rule to those files only.
      'import/prefer-default-export': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-props-no-spreading': 'off',
      'react/require-default-props': 'off',
      'react/function-component-definition': [
        'error',
        { namedComponents: 'arrow-function', unnamedComponents: 'arrow-function' },
      ],
      // Project convention (IMPLEMENT.md §1): named exports only, everywhere
      // except the small set of Next.js file conventions below.
      'no-restricted-exports': ['error', { restrictDefaultExports: { direct: true } }],
      'jsx-a11y/label-has-associated-control': [
        'error',
        {
          controlComponents: ['Input', 'Textarea', 'Select'],
          assert: 'htmlFor',
        },
      ],
    },
  },
  {
    files: [
      'src/app/**/page.tsx',
      'src/app/**/layout.tsx',
      'src/app/**/loading.tsx',
      'src/app/**/error.tsx',
      'src/app/**/not-found.tsx',
      'src/app/**/route.ts',
      'src/proxy.ts',
      'next.config.ts',
      '*.config.ts',
    ],
    rules: {
      'no-restricted-exports': 'off',
      'import/prefer-default-export': 'off',
      // Config/tooling files (vitest.config.ts, etc.) legitimately import
      // packages that only need to exist in devDependencies.
      'import/no-extraneous-dependencies': 'off',
    },
  },
  prettierConfig,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'mobile/**',
    'node_modules/**',
    'prisma/migrations/**',
    'scripts/**',
    'tests/**',
    '*.config.mjs',
    'eslint.config.mjs',
    'postcss.config.mjs',
  ]),
]);

export default eslintConfig;
