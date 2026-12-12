import react from '@vitejs/plugin-react'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Ressources de pdf.js (décodeurs wasm des PDF scannés, polices standard, cmaps, profils ICC), servies sous
// pdfjs/<dossier>/ depuis node_modules : rien de copié dans le dépôt, aucun CDN.
const pdfjsRoot = 'node_modules/pdfjs-dist'
const pdfjsDirs = ['wasm', 'standard_fonts', 'cmaps', 'iccs']
function pdfjsAssets(): Plugin {
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = req.url?.split('?')[0].match(/\/pdfjs\/([a-z_]+)\/([\w.-]+)$/)
        if (!m || !pdfjsDirs.includes(m[1])) return next()
        try {
          res.end(readFileSync(join(pdfjsRoot, m[1], m[2])))
        } catch {
          next()
        }
      })
    },
    generateBundle() {
      for (const dir of pdfjsDirs)
        for (const name of readdirSync(join(pdfjsRoot, dir)))
          this.emitFile({ type: 'asset', fileName: `pdfjs/${dir}/${name}`, source: readFileSync(join(pdfjsRoot, dir, name)) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/guitar-tab-app/',
  plugins: [react(), pdfjsAssets()],
  // SoundTouch vit dans un dossier « .dist » : sans ce renommage, son morceau serait un fichier caché, que le
  // déploiement sur GitHub Pages ignore.
  build: {
    rollupOptions: { output: { chunkFileNames: (c) => `assets/${c.name.replace(/^\./, '')}-[hash].js` } },
    // Le morceau PdfViewer (pdf.js) est chargé à la demande (506 kB).
    chunkSizeWarningLimit: 510,
  },
  test: { environment: 'jsdom' },
})
