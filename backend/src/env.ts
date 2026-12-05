import dotenv from 'dotenv';

// Must be the first import in server.ts: other modules (e.g. routes/auth/login.ts)
// read process.env at module load, and imports are hoisted above any call in server.ts.
dotenv.config({ quiet: true });
