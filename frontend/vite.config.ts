import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// `vite build` (default) builds only the public LapDyno app (index.html) for Firebase hosting.
// `vite build --mode paddock` builds only the local WTCC Paddock console into dist-paddock/,
// so the paddock UI can never ship to lapdyno.web.app.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwindcss()],
  define:
    mode === 'paddock'
      ? {
          'import.meta.env.VITE_GEMINI_API_KEY': JSON.stringify(''),
          'import.meta.env.VITE_GOOGLE_API_KEY': JSON.stringify(''),
        }
      : undefined,
  build:
    mode === 'paddock'
      ? {
          outDir: 'dist-paddock',
          emptyOutDir: true,
          rollupOptions: { input: { paddock: 'paddock.html' } },
        }
      : undefined,
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api/paddock': {
        target: 'http://127.0.0.1:8765',
        changeOrigin: true,
      },
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
}))
