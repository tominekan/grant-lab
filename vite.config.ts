/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // All tests live in tests/ (mirroring src/), never next to the code.
    // UI tests (tests/ui/**/*.test.tsx) opt into jsdom with a `// @vitest-environment jsdom` docblock.
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
})
