import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served from https://<owner>.github.io/limitboard-dashboard/
export default defineConfig({
  base: '/limitboard-dashboard/',
  plugins: [react()],
});
