import { defineConfig } from 'vite';
import path from 'node:path';

export default defineConfig({
  publicDir: false,
  build: {
    outDir: path.resolve(import.meta.dirname, '../backend/app/static_private'),
    emptyOutDir: true,
    copyPublicDir: false,
    minify: true,
    sourcemap: false,
    lib: {
      entry: path.resolve(import.meta.dirname, './private_offline/offlineEngine.ts'),
      name: 'TrackDynoBusinessOfflineEngine',
      formats: ['es'],
      fileName: () => 'business_offline_bundle.mjs',
    },
  },
});
