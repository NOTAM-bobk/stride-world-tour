import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Extra hostnames allowed to reach the local dev/preview server (comma separated
// in STRIDE_DEV_HOSTS). Used for sandbox preview hosts; not needed in production.
const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const extraHosts = (env.STRIDE_DEV_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);
const allowedHosts = extraHosts.length ? extraHosts : undefined;

export default defineConfig({
  plugins: [react()],
  server: { allowedHosts },
  preview: { allowedHosts },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
});
