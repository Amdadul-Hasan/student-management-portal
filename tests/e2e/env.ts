import path from 'path';

export const TMP_DIR = path.join(__dirname, '.tmp');
export const DB_FILE = path.join(TMP_DIR, 'e2e.sqlite');
export const AUTH_FILE = path.join(TMP_DIR, 'admin-state.json');
export const ADMIN_USERNAME = 'e2e-admin';
export const ADMIN_PASSWORD = 'e2e-pass-123';
