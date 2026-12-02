module.exports = {
  apps: [
    {
      // IMPORTANT: must run as a single instance — sessions, rate limits,
      // and SQLite access are all in-process/single-file state. Do NOT set
      // instances > 1 or exec_mode: 'cluster'.
      name: 'portal-api',
      cwd: './backend',
      script: 'src/server.js',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
