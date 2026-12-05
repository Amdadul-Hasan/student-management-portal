import { request } from '@playwright/test';
import { ADMIN_PASSWORD, ADMIN_USERNAME, AUTH_FILE } from './env';
import { WEB_URL } from './ports';

// Log in once and share the session with every test. The login endpoint is
// limited to 10/min per IP, so tests must not each log in through the UI/API.
export default async function globalSetup(): Promise<void> {
  const api = await request.newContext({ baseURL: WEB_URL });
  const res = await api.post('/api/login', { data: { username: ADMIN_USERNAME, password: ADMIN_PASSWORD } });
  if (!res.ok()) throw new Error(`e2e admin login failed: ${res.status()} ${await res.text()}`);
  await api.storageState({ path: AUTH_FILE });
  await api.dispose();
}
