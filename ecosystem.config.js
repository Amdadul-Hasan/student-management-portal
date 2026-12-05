module.exports = {
  apps: [
    {
      // IMPORTANT: must run as a single instance — sessions, rate limits,
      // and SQLite access are all in-process/single-file state. Do NOT set
      // instances > 1 or exec_mode: 'cluster'.
      // One process serves both the API (/api) and the built React app
      // (frontend/dist), so run `npm run build` before starting it.
      name: 'student-portal',
      cwd: './backend',
      // Run the TypeScript source directly via tsx (there is no backend build step).
      // Needs dependencies installed from the repo root (`npm ci`),
      // because tsx and portal-shared live in the root node_modules.
      script: '../node_modules/tsx/dist/cli.mjs',
      args: 'src/server.ts',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
