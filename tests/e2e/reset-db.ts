import fs from 'fs';
import { DB_FILE, TMP_DIR } from './env';

// Runs before the e2e backend starts (see playwright.config.ts), so it opens a fresh DB.
// Plain Node instead of mkdir/rm so it works on Windows too.
fs.mkdirSync(TMP_DIR, { recursive: true });
for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) fs.rmSync(f, { force: true });
