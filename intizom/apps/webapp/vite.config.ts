import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@intizom/shared-types': resolve(__dirname, '../../packages/shared-types/src/index.ts'),
      '@intizom/shared-logic': resolve(__dirname, '../../packages/shared-logic/src/index.ts'),
      '@intizom/prayer-utils': resolve(__dirname, '../../packages/prayer-utils/src/index.ts'),
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
  },
});
