// E2E-specific ports so the suite never touches the dev servers on 4000/5173.
export const API_PORT = 4100;
export const WEB_PORT = 5174;
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;
