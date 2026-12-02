module.exports = {
  apps: [
    {
      name: 'portal-api',
      cwd: './backend',
      script: 'src/server.js',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
