import fs from 'fs';
import { AUTH_FILE, DB_FILE } from './env';

export default function globalTeardown(): void {
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`, AUTH_FILE]) {
    try {
      fs.rmSync(f, { force: true });
    } catch {
      // Best-effort cleanup; on Windows the sqlite handle can linger briefly.
    }
  }
}
