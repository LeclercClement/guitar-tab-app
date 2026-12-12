import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  base: '/guitar-tab-app/',
  plugins: [react()],
  // SoundTouch vit dans un dossier « .dist » : sans ce renommage, son morceau serait un fichier caché, que le
  // déploiement sur GitHub Pages ignore.
  build: { rollupOptions: { output: { chunkFileNames: (c) => `assets/${c.name.replace(/^\./, '')}-[hash].js` } } },
  test: { environment: 'jsdom' },
})
