import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: [
      'tests/unit/**/*.test.ts',
      'tests/unit/**/*.test.tsx',
      'tests/integration/**/*.test.ts',
      'tests/integration/**/*.test.tsx',
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/generated/**',
        'src/types/**',
        '**/*.d.ts',
        '**/route.ts',
        '**/page.tsx',
        '**/layout.tsx',
        '**/providers.tsx',
      ],
      // Baselines measured 2026-09-06 (the suite deliberately covers pure
      // logic; API routes/components are exercised by scripts/verify-*.ts).
      // Set just under the measured values so the check is a guard against
      // regressions rather than a moving target that breaks CI.
      thresholds: {
        statements: 20,
        branches: 20,
        functions: 15,
        lines: 20,
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
