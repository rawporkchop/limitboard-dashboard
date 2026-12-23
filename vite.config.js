import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://<owner>.github.io/limitboard-dashboard/
export default defineConfig({
  base: '/limitboard-dashboard/',
  plugins: [react()],
  // three.js lives in its own lazily loaded chunk (Board3D), about 1 MB.
  build: { chunkSizeWarningLimit: 1200 },
});
