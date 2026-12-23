import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(() => ({
  // Served from the site root (local docker dev); no public Pages deployment.
  base: '/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // The element dataset is large; few workers keep memory bounded locally.
    minWorkers: 1,
    maxWorkers: 2,
  },
}))
