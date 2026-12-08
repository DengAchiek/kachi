import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({ mode }) => {
  const apiPort = loadEnv(mode, '.', '').API_PORT || '8787';
  const apiTarget = `http://127.0.0.1:${apiPort}`;
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': apiTarget,
        '/uploads': apiTarget,
      },
    },
  };
});
