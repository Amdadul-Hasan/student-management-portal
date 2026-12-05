// Runs before each test file imports app modules: auth/login.ts validates these at module load.
process.env.ADMIN_USERNAME = 'prof';
process.env.ADMIN_PASSWORD = 'secret123';
process.env.NODE_ENV = 'test';
