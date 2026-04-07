import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3030,
    host: '0.0.0.0',
  },
  preview: {
    port: 3030,
    host: '0.0.0.0',
  },
  // Workspace package — exclude from pre-bundling so Vite resolves it
  // through pnpm symlink + package.json `exports` on every request,
  // instead of caching a stale path in node_modules/.vite.
  optimizeDeps: {
    exclude: ['@meetflow/shared-types'],
  },
});
