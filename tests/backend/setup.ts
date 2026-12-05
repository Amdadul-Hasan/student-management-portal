// Runs before each test file imports app modules: auth/login.ts validates these at module load.
process.env.ADMIN_USERNAME = 'prof';
process.env.ADMIN_PASSWORD = 'secret123';
process.env.NODE_ENV = 'test';

// TypeORM loads migration files by glob with Node's own require, which vitest does not hook.
// tsx (already a backend dependency) lets that require read the .ts files.
import { register } from 'tsx/cjs/api';
register();
