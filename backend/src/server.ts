import dotenv from 'dotenv';
import path from 'path';
import { createDb } from './db';
import { createApp } from './app';

dotenv.config({ quiet: true });

const dbPath = process.env.DB_PATH
  ? path.resolve(__dirname, '..', process.env.DB_PATH)
  : path.join(__dirname, '..', 'data.sqlite');

async function main(): Promise<void> {
  const db = await createDb(dbPath);
  const app = createApp(db);
  const port = process.env.PORT || 4000;

  // Bind to localhost only: the API must only be reachable via the Nginx
  // reverse proxy on the same machine. Binding 0.0.0.0 would let anyone hit
  // the API directly, bypassing Nginx (and TLS) entirely, and since
  // `trust proxy` is unconditionally on, a direct client could forge its own
  // X-Forwarded-For and dodge rate limiting.
  app.listen(Number(port), '127.0.0.1', () => console.log(`API listening on ${port}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
