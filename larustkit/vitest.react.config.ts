import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['resources/js/react/**/*.test.tsx'],
    environment: 'jsdom',
    setupFiles: ['resources/js/react/test/setup.ts'],
  },
})
