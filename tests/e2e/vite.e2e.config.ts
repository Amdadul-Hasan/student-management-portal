import { defineConfig, mergeConfig } from 'vite';
import appConfig from '../../frontend/vite.config';
import { API_URL } from './ports';

// The app config proxies /api to localhost:4000. Reuse it (plugins) and only
// point the proxy at the e2e backend. Run with cwd = frontend/.
export default mergeConfig(
  appConfig,
  defineConfig({ server: { proxy: { '/api': API_URL } } }),
);
