import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(() => ({
  // Served from the site root (local docker dev); no public Pages deployment.
  base: '/',
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // The Playwright specs run under `npm run test:e2e`, not Vitest.
    exclude: [...configDefaults.exclude, 'e2e/**'],
    // The element dataset is large; few workers keep memory bounded locally.
    minWorkers: 1,
    maxWorkers: 2,
  },
}))
