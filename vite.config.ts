import { alphaTab } from '@coderline/alphatab-vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Ressources de pdf.js (décodeurs wasm des PDF scannés, polices standard, cmaps, profils ICC) et d'alphaTab
// (police Bravura, soundfont), servies sous <dossier>/ depuis node_modules : rien de copié dans le dépôt, aucun CDN.
const assetDirs: Record<string, string> = {
  'pdfjs/wasm': 'node_modules/pdfjs-dist/wasm',
  'pdfjs/standard_fonts': 'node_modules/pdfjs-dist/standard_fonts',
  'pdfjs/cmaps': 'node_modules/pdfjs-dist/cmaps',
  'pdfjs/iccs': 'node_modules/pdfjs-dist/iccs',
  'alphatab/font': 'node_modules/@coderline/alphatab/dist/font',
  'alphatab/soundfont': 'node_modules/@coderline/alphatab/dist/soundfont',
}
// alphaTab : seulement ce que Safari lit (woff2, woff, otf), la soundfont utilisée et les licences.
const skipped = /^Bravura\.(svg|eot)$|^sonivox\.sf2$/
function libraryAssets(): Plugin {
  return {
    name: 'library-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = req.url?.split('?')[0].match(/\/(\w+\/[a-z_]+)\/([\w.-]+)$/)
        if (!m || !assetDirs[m[1]]) return next()
        try {
          res.end(readFileSync(join(assetDirs[m[1]], m[2])))
        } catch {
          next()
        }
      })
    },
    generateBundle() {
      for (const [dir, source] of Object.entries(assetDirs))
        for (const name of readdirSync(source).filter((n) => !skipped.test(n)))
          this.emitFile({ type: 'asset', fileName: `${dir}/${name}`, source: readFileSync(join(source, name)) })
    },
    // Hors ligne : sw.js reçoit la liste de tout dist/ (chemins relatifs à la portée) et une version tirée de son contenu.
    writeBundle({ dir = 'dist' }) {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && e.name !== 'sw.js')
        .map((e) => relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/'))
        .sort()
      const hash = createHash('sha256')
      for (const file of files) hash.update(file).update(readFileSync(join(dir, file)))
      const precache = { version: hash.digest('hex').slice(0, 12), files }
      const sw = join(dir, 'sw.js')
      writeFileSync(sw, `self.__PRECACHE__ = ${JSON.stringify(precache)}\n` + readFileSync(sw, 'utf8'))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/guitar-tab-app/',
  // alphaTab : son plugin prépare le worker et l'audio worklet ; ses ressources passent par libraryAssets.
  plugins: [react(), libraryAssets(), alphaTab({ assetOutputDir: false })],
  // SoundTouch vit dans un dossier « .dist » : sans ce renommage, son morceau serait un fichier caché, que le
  // déploiement sur GitHub Pages ignore.
  build: {
    rollupOptions: { output: { chunkFileNames: (c) => `assets/${c.name.replace(/^\./, '')}-[hash].js` } },
    // Les morceaux PdfViewer (pdf.js, 506 kB) et alphaTab (1,25 MB) sont chargés à la demande.
    chunkSizeWarningLimit: 1260,
  },
  test: { environment: 'jsdom' },
})
