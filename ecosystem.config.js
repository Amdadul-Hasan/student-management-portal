module.exports = {
  apps: [
    {
      // IMPORTANT: must run as a single instance — sessions, rate limits,
      // and SQLite access are all in-process/single-file state. Do NOT set
      // instances > 1 or exec_mode: 'cluster'.
      name: 'portal-api',
      cwd: './backend',
      // Run the TypeScript source directly via tsx (there is no build step).
      // Needs dependencies installed from the repo root (`npm install`),
      // because tsx and portal-shared live in the root node_modules.
      // NOTE: untested under PM2 itself; check `pm2 logs portal-api` in
      // staging before deploying to production.
      script: '../node_modules/tsx/dist/cli.mjs',
      args: 'src/server.ts',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
