module.exports = {
  apps: [
    {  
      name: 'student-portal',
      cwd: './backend',
      script: '../node_modules/tsx/dist/cli.mjs',
      args: 'src/server.ts',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
