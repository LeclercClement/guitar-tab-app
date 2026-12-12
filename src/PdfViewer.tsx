// Tablature PDF : pages en colonne à la largeur du panneau, saut d'un écran, zoom (fiche étape 6).
// Build « legacy » de pdf.js : la build normale utilise Map.getOrInsertComputed, absent de Safari 17/18.
// Safari 17.4 et plus : pdf.js utilise Promise.withResolvers, non polyfillé ici.
import { getDocument, GlobalWorkerOptions, type PDFPageProxy, type RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { clampZoom, currentPage, drawnPages, layoutPages, maxZoom, minZoom, pageGap, pixelRatio, pointAt, screenStep, stepZoom, yOf, zoomText } from './pdf.ts'

GlobalWorkerOptions.workerSrc = workerUrl
// Ressources servies avec l'appli (plugin pdfjs-assets de vite.config.ts) : sans elles, un PDF scanné reste blanc.
const resources = import.meta.env.BASE_URL + 'pdfjs/'
// Rend la mémoire d'un canevas tout de suite (Safari iPad la garde sinon jusqu'au ramasse-miettes).
const free = (c: Element | null | undefined) => {
  if (c instanceof HTMLCanvasElement) c.width = c.height = 0
}

type Anchor = { point: { page: number; at: number }; ay: number; ax: number; xAt: number }

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

// Une page : rectangle blanc aux bonnes proportions, dessiné seulement près de la vue, 150 ms après le dernier changement de taille.
function Page({ page, width, height, draw, label }: { page: PDFPageProxy; width: number; height: number; draw: boolean; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const holder = ref.current!
    if (!draw || width < 1) {
      free(holder.firstElementChild)
      holder.replaceChildren()
      return
    }
    let task: RenderTask | undefined
    let canvas: HTMLCanvasElement | undefined
    const timer = setTimeout(() => {
      const ratio = pixelRatio(width, height, devicePixelRatio || 1)
      canvas = document.createElement('canvas')
      canvas.width = Math.floor(width * ratio)
      canvas.height = Math.floor(height * ratio)
      const viewport = page.getViewport({ scale: canvas.width / page.getViewport({ scale: 1 }).width })
      task = page.render({ canvas, viewport })
      // Dessiné à côté puis échangé : l'ancienne image reste (étirée) pendant le rendu.
      const drawn = canvas
      task.promise.then(
        () => {
          free(holder.firstElementChild)
          holder.replaceChildren(drawn)
          canvas = undefined
        },
        () => {},
      )
    }, 150)
    return () => {
      clearTimeout(timer)
      task?.cancel()
      free(canvas)
    }
  }, [page, width, height, draw])
  return <div ref={ref} className="pdf-page" role="img" aria-label={label} style={{ width, height }} />
}

interface Props {
  url: string
  pageKeys: boolean
  zoom?: number // zoom retrouvé à l'ouverture (étape 8)
  onZoomChange?: (zoom: number) => void
}

export default function PdfViewer({ url, pageKeys, zoom: savedZoom, onZoomChange }: Props) {
  const [state, setState] = useState<{ pages?: PDFPageProxy[]; ratios?: number[]; error?: 'password' | 'broken' }>({})
  const [zoom, setZoom] = useState(() => clampZoom(Number(savedZoom) || 1))
  const pinching = useRef(false)
  // Enregistré à chaque changement, en fin de geste pour le pincement.
  useEffect(() => {
    if (!pinching.current) onZoomChange?.(zoom)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom])
  const [view, setView] = useState({ width: 0, height: 0, top: 0, scrollHeight: 0 })
  const [message, setMessage] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const anchor = useRef<Anchor>({ point: { page: 0, at: 0 }, ay: pageGap, ax: 0, xAt: 0 })

  const { pages, ratios = [], error } = state
  const pageWidth = Math.max(0, view.width - 2 * pageGap) * zoom
  const layout = layoutPages(ratios, pageWidth)
  const layoutRef = useRef(layout)
  const zoomRef = useRef(zoom)
  const onZoomChangeRef = useRef(onZoomChange)
  const zoomToRef = useRef(zoomTo)
  const keyRef = useRef(onKey)
  // Dernières valeurs pour les écouteurs posés une seule fois.
  useLayoutEffect(() => {
    layoutRef.current = layout
    zoomRef.current = zoom
    onZoomChangeRef.current = onZoomChange
    zoomToRef.current = zoomTo
    keyRef.current = onKey
  })

  useEffect(() => {
    const task = getDocument({
      url,
      wasmUrl: resources + 'wasm/',
      standardFontDataUrl: resources + 'standard_fonts/',
      cMapUrl: resources + 'cmaps/',
      iccUrl: resources + 'iccs/',
    })
    task.promise
      .then(async (doc) => {
        const pages = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)))
        const ratios = pages.map((p) => {
          const v = p.getViewport({ scale: 1 })
          return v.height / v.width
        })
        setState({ pages, ratios })
      })
      .catch((e: unknown) => {
        // destroy() au démontage rejette aussi la promesse : rien à afficher alors.
        if (!task.destroyed) setState({ error: (e as Error)?.name === 'PasswordException' ? 'password' : 'broken' })
      })
    return () => {
      task.destroy()
    }
  }, [url])

  function measure() {
    const el = scrollRef.current
    if (!el) return
    setView({ width: el.clientWidth, height: el.clientHeight, top: el.scrollTop, scrollHeight: el.scrollHeight })
  }

  // Largeur du panneau suivie (séparateur, rotation, Split View).
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [error])

  // Après un changement de taille des pages : le point retenu revient au même endroit de la vue.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const { point, ay, ax, xAt } = anchor.current
    el.scrollTop = yOf(layoutRef.current, point) - ay
    el.scrollLeft = xAt * el.scrollWidth - ax
    measure()
  }, [pageWidth, pages])

  function onScroll() {
    const el = scrollRef.current!
    anchor.current = { point: pointAt(layoutRef.current, el.scrollTop), ay: 0, ax: 0, xAt: el.scrollLeft / (el.scrollWidth || 1) }
    measure()
  }

  // Zoom ancré au point (x, y) de la vue ; par défaut le haut à gauche.
  function zoomTo(z: number, x = 0, y = 0) {
    const el = scrollRef.current
    if (!el || !pages) return
    const next = clampZoom(z)
    anchor.current = { point: pointAt(layoutRef.current, el.scrollTop + y), ay: y, ax: x, xAt: (el.scrollLeft + x) / (el.scrollWidth || 1) }
    setZoom(next)
    return next
  }
  const announce = (z: number | undefined) => z !== undefined && setMessage(z === 1 ? 'Ajusté à la largeur.' : `Zoom ${Math.round(z * 100)} %.`)

  function move(direction: 1 | -1 | 'top' | 'bottom') {
    const el = scrollRef.current
    if (!el) return
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    if (typeof direction === 'number') el.scrollBy({ top: direction * screenStep(el.clientHeight), behavior })
    else el.scrollTo({ top: direction === 'top' ? 0 : el.scrollHeight, behavior })
  }

  // Pincement (iPad et trackpad Mac) : événements gesture* de Safari.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let start = 1
    type Gesture = Event & { scale: number; clientX: number; clientY: number }
    const onStart = (e: Event) => {
      e.preventDefault()
      start = zoomRef.current
      pinching.current = true
    }
    const onChange = (e: Event) => {
      e.preventDefault()
      const g = e as Gesture
      const r = el.getBoundingClientRect()
      // Safari iPad ne donne pas toujours la position du pincement : centre du panneau alors.
      const x = Number.isFinite(g.clientX) ? g.clientX - r.left : r.width / 2
      const y = Number.isFinite(g.clientY) ? g.clientY - r.top : r.height / 2
      zoomToRef.current(start * g.scale, x, y)
    }
    const onEnd = (e: Event) => {
      e.preventDefault()
      pinching.current = false
      announce(zoomRef.current)
      onZoomChangeRef.current?.(zoomRef.current)
    }
    el.addEventListener('gesturestart', onStart)
    el.addEventListener('gesturechange', onChange)
    el.addEventListener('gestureend', onEnd)
    return () => {
      el.removeEventListener('gesturestart', onStart)
      el.removeEventListener('gesturechange', onChange)
      el.removeEventListener('gestureend', onEnd)
    }
  }, [error])

  function onKey(event: KeyboardEvent) {
    const t = event.target
    if (event.defaultPrevented || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && t.type !== 'range')) return
    let done = true
    if (event.metaKey || event.ctrlKey) {
      if (event.key === '+' || event.key === '=') announce(zoomTo(stepZoom(zoom, 1)))
      else if (event.key === '-') announce(zoomTo(stepZoom(zoom, -1)))
      else if (event.key === '0') announce(zoomTo(1))
      else done = false
    } else if (event.altKey) done = false
    else if (event.key === 'PageDown') move(1)
    else if (event.key === 'PageUp') move(-1)
    else if (!pageKeys) done = false
    else if (event.key === ' ') move(event.shiftKey ? -1 : 1)
    else if (event.key === 'ArrowRight') move(1)
    else if (event.key === 'ArrowLeft') move(-1)
    else if (event.key === 'Home') move('top')
    else if (event.key === 'End') move('bottom')
    else done = false
    if (done) event.preventDefault()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (error) {
    const [title, text] =
      error === 'password'
        ? ['PDF protégé par un mot de passe', 'Enregistrez-en une copie sans mot de passe dans le dossier du morceau, puis réimportez le dossier Guitare.']
        : ['PDF illisible', 'Ce fichier est peut-être endommagé. Ouvrez-le dans Aperçu ou Fichiers pour vérifier.']
    return (
      <div className="placeholder" role="alert">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h6" />
        </svg>
        <p className="placeholder-title">{title}</p>
        <p className="secondary">{text}</p>
      </div>
    )
  }

  const count = pages?.length ?? 0
  const bottom = view.top + view.height
  const current = currentPage(layout, view.top, bottom)
  const { first, last } = drawnPages(layout, view.top, bottom)
  const atTop = view.top <= 1
  const atBottom = bottom >= view.scrollHeight - 1

  return (
    <div className="pdf">
      <div className="pdf-scroll" ref={scrollRef} tabIndex={0} aria-label="Tablature" onScroll={onScroll}>
        {pages ? (
          <div className="pdf-pages">
            {pages.map((p, i) => (
              <Page key={i} page={p} width={pageWidth} height={layout.heights[i]} draw={i >= first && i <= last} label={`Page ${i + 1} sur ${count}`} />
            ))}
          </div>
        ) : (
          <p className="loading pdf-loading">Chargement…</p>
        )}
      </div>
      <div className="pdf-bar" role="toolbar" aria-label="Tablature PDF">
        <button className="zoom-step" aria-label="Zoom arrière" title="Zoom arrière (⌘−)" aria-keyshortcuts="Meta+-" disabled={!pages || zoom <= minZoom} onClick={() => zoomTo(stepZoom(zoom, -1))}>
          <Icon>
            <path d="M5 12h14" />
          </Icon>
        </button>
        <button className="zoom-fit" aria-label="Ajuster à la largeur" title="Ajuster à la largeur (⌘0)" aria-keyshortcuts="Meta+0" disabled={!pages || zoom === 1} onClick={() => zoomTo(1)}>
          {zoomText(zoom)}
        </button>
        <button className="zoom-step" aria-label="Zoom avant" title="Zoom avant (⌘+)" aria-keyshortcuts="Meta+=" disabled={!pages || zoom >= maxZoom} onClick={() => zoomTo(stepZoom(zoom, 1))}>
          <Icon>
            <path d="M5 12h14M12 5v14" />
          </Icon>
        </button>
        <span className="pdf-count" title={pages ? `Page ${current + 1} sur ${count}` : undefined}>
          {pages ? `${current + 1} / ${count}` : '– / –'}
        </span>
        <button className="page-step" aria-label="Reculer" title="Reculer (Page précédente)" aria-keyshortcuts="PageUp" disabled={!pages || atTop} onClick={() => move(-1)}>
          <Icon>
            <path d="m6 15 6-6 6 6" />
          </Icon>
        </button>
        <button className="page-step" aria-label="Avancer" title="Avancer (Page suivante)" aria-keyshortcuts="PageDown" disabled={!pages || atBottom} onClick={() => move(1)}>
          <Icon>
            <path d="m6 9 6 6 6-6" />
          </Icon>
        </button>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {message}
      </p>
    </div>
  )
}
