import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // GitHub Pages project site is served from /element-forge/.
  base: mode === 'production' ? '/element-forge/' : '/',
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
