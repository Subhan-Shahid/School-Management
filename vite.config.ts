import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    // Output frontend build into the Electron workspace so that the files are
    // automatically picked up by electron-builder
    outDir: path.resolve(__dirname, 'electron/dist'),
    emptyOutDir: true,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom']
          }
        }
      },
  },
  server: {
    host: "::",
    port: 5173,
    strictPort: false,
    open: true,
    proxy: {
      '/api': 'http://127.0.0.1:5000'
    }
  },
})
