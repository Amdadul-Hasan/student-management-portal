import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// tests/e2e is Playwright (npm run test:e2e), not vitest.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "backend",
          environment: "node",
          include: ["tests/backend/**/*.test.ts", "tests/shared/**/*.test.ts"],
          // Sets the admin credentials before any app module loads (login.ts reads them at import time).
          setupFiles: ["tests/backend/setup.ts"],
        },
      },
      {
        plugins: [react()],
        test: {
          name: "frontend",
          environment: "jsdom",
          include: ["tests/frontend/**/*.test.{ts,tsx}"],
          setupFiles: ["tests/frontend/setup.ts"],
        },
      },
    ],
  },
});
