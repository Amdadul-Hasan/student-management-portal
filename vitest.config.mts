import { defineConfig } from 'vitest/config';

// tests/e2e is Playwright (npm run test:e2e), not vitest.
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      include: ['frontend/src/**/*.{ts,tsx}'],
      exclude: ['frontend/src/main.tsx'],
      reporter: [['text', { skipFull: false, maxCols: 120 }], 'html'],
      reportsDirectory: 'coverage',
    },
    // two separate test groups, each with its own settings
    projects: [
      {
        test: {
          name: 'backend',
          environment: 'node', // no fake browser
          include: ['tests/backend/**/*.test.ts', 'tests/shared/**/*.test.ts'],
          // Sets the admin credentials before any app module loads (login.ts reads them at import time).
          setupFiles: ['tests/backend/setup.ts'],
        },
      },
      {
        oxc: { jsx: { runtime: 'automatic' } }, // JSX without importing React
        test: {
          name: 'frontend',
          environment: 'jsdom', // fake browser
          include: ['tests/frontend/**/*.test.{ts,tsx}'],
          setupFiles: ['tests/frontend/setup.ts'],
        },
      },
    ],
  },
});
