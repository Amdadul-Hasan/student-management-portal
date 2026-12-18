import fs from 'fs';
import { AUTH_FILE } from './env';

// The sqlite DB and its -wal/-shm files are held open by the e2e backend.
// Playwright stops webServer only AFTER globalTeardown, so unlinking them here
// fails with EPERM on Windows. reset-db.ts already removes them at startup,
// which is reliable on Windows, macOS and Linux.
export default function globalTeardown(): void {
  fs.rmSync(AUTH_FILE, { force: true });
}
