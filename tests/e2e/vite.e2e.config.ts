import { API_URL } from './ports';

export default async () => {
  const { defineConfig } = await import('vite');

  return defineConfig({
    server: { proxy: { '/api': API_URL } },
  });
};
