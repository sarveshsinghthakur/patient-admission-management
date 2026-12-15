import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Local dev: the Vite server proxies /api to the Python backend on :8000.
// In production both are served from the same origin by Vercel.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
