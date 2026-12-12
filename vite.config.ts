import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  base: '/guitar-tab-app/',
  plugins: [react()],
  test: { environment: 'jsdom' },
})
