/// <reference types="vitest/config" />
import { defineConfig } from 'vitest/config';
import { loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';
import { mockSsePlugin } from './dev/mockSse';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const serverAddress = env.SERVER_ADDRESS ?? 'http://localhost:8080';
  const mockAtivo = env.VITE_MOCK === '1';
  const proxy: Record<string, ProxyOptions> = mockAtivo
    ? {}
    : {
        '/api': {
          target: serverAddress,
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ''),
        },
      };

  return {
    plugins: [react(), ...(mockAtivo ? [mockSsePlugin()] : [])],
    server: {
      proxy,
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./vitest.setup.ts'],
    },
  };
});
