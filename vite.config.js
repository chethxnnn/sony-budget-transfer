import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Source maps: on for test builds (npm run build:test), off for production
// (npm run build, which the MTA uses). Dev server (npm run dev) always has them.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: './',
  build: {
    sourcemap: mode !== 'production',
  },
}));
