import path from 'path';
import { defineConfig, devices } from '@playwright/test';
import { ADMIN_PASSWORD, ADMIN_USERNAME, AUTH_FILE, DB_FILE, TMP_DIR } from './env';
import { API_PORT, API_URL, WEB_PORT, WEB_URL } from './ports';

const root = path.resolve(__dirname, '../..');

// Both servers use e2e-only ports and a throwaway DB, and are never reused, so a
// run can't touch the dev servers or backend/data.sqlite. If a port is taken the
// run fails loudly. One shared sqlite DB, so a single worker, no parallelism.
export default defineConfig({
  testDir: '.',
  outputDir: path.join(TMP_DIR, 'results'),
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: WEB_URL,
    storageState: AUTH_FILE,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Fresh DB on every start: remove the old files before the backend opens them.
      command: `mkdir -p "${TMP_DIR}" && rm -f "${DB_FILE}" "${DB_FILE}-wal" "${DB_FILE}-shm" && npx tsx src/server.ts`,
      cwd: path.join(root, 'backend'),
      url: `${API_URL}/api/health`,
      reuseExistingServer: false,
      env: {
        PORT: String(API_PORT),
        DB_PATH: DB_FILE,
        ADMIN_USERNAME,
        ADMIN_PASSWORD,
        NODE_ENV: 'test',
        SESSION_SECRET: 'e2e-session-secret-not-for-production',
      },
    },
    {
      command: `npx vite --config ../tests/e2e/vite.e2e.config.ts --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      cwd: path.join(root, 'frontend'),
      url: WEB_URL,
      reuseExistingServer: false,
    },
  ],
});
