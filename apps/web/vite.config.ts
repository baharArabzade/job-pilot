import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const apiPort = process.env.API_PORT ?? '3001'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // The browser only talks to Vite. /api is forwarded to the Hono server so
    // the page and the API share one origin, the same split CloudFront will
    // make in production, and neither side needs CORS.
    // Both sides read API_PORT. Other tools often set PORT, which would send
    // this proxy to a different port than the API.
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
})
