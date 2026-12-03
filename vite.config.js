import { defineConfig } from 'vite';

// v5 (3D): Vite empacota o motor 3D (Three.js bundled, zero CDN).
// base relativo ('.') para o APK/Capacitor servir de arquivo local.
// build → dist/, que o Capacitor usa como webDir.
export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 8080,
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
});
