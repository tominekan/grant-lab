/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // All tests live in tests/ (mirroring src/), never next to the code.
    include: ['tests/**/*.test.ts'],
  },
})
