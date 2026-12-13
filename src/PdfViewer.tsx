// Tablature PDF : pages en colonne à la largeur du panneau, saut d'un écran, zoom (fiche étape 6),
// repères liés à la vidéo et marque-page « Arrêté ici » (fiche reperes-pdf).
// Build « legacy » de pdf.js : la build normale utilise Map.getOrInsertComputed, absent de Safari 17/18.
// Safari 17.4 et plus : pdf.js utilise Promise.withResolvers, non polyfillé ici.
import { getDocument, GlobalWorkerOptions, type PDFPageProxy, type RenderTask } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { clampZoom, currentPage, drawnPages, layoutPages, maxZoom, minZoom, pageGap, pixelRatio, pointAt, pointIn, ratio, screenStep, scrollTarget, stepZoom, yOf, zoomText } from './pdf.ts'
import { markerName, type Marker, type TabPoint } from './player.ts'

GlobalWorkerOptions.workerSrc = workerUrl
// Place d'un drapeau ou du ruban sur sa page ; sans `x`, le CSS le range dans la marge.
const at = ({ at, x }: TabPoint) => ({ top: `${at * 100}%`, ...(x !== undefined && { left: `${x * 100}%` }) })
const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')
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
// `children` : drapeaux et marque-page posés sur la page, par-dessus le dessin.
function Page({ page, width, height, draw, label, children, onClick }: { page: PDFPageProxy; width: number; height: number; draw: boolean; label: string; children?: ReactNode; onClick?: (e: MouseEvent<HTMLDivElement>) => void }) {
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
  return (
    <div className="pdf-page" style={{ width, height }} onClick={onClick}>
      <div ref={ref} className="pdf-canvas" role="img" aria-label={label} />
      {children}
    </div>
  )
}

// Réglages retrouvés à l'ouverture : zoom (étape 8), marque-page « Arrêté ici », suivi de la vidéo (absent : activé).
export interface PdfSettings {
  zoom?: number
  stop?: TabPoint
  follow?: false
}

export interface PdfControl {
  // Fait défiler jusqu'au repère i ; `auto` (suivi pendant la lecture) : seulement si le suivi est activé
  // et que la tablature n'a pas été déplacée à la main dans les 5 dernières secondes.
  show(i: number, auto?: boolean): void
}

// Liaison avec les repères de la vidéo (absente sans vidéo).
export interface PdfLink {
  file: string // nom du fichier, clé de Marker.tabs
  markers: Marker[]
  current: number // section en cours de la vidéo, -1 avant le premier repère
  placing?: number // repère en cours de placement
  onPlace: (i: number, point?: TabPoint) => void // sans point : retiré de la tablature
  onCancel: () => void
  onMarkerClick: (i: number) => void
}

interface Props {
  url: string
  pageKeys: boolean
  settings?: PdfSettings
  onSettingsChange?: (settings: PdfSettings) => void
  link?: PdfLink
  controlRef?: { current: PdfControl | null }
}

const validPoint = (p: TabPoint | undefined, count: number): p is TabPoint =>
  !!p && Number.isInteger(p.page) && p.page >= 0 && p.page < count && Number.isFinite(p.at)

export default function PdfViewer({ url, pageKeys, settings, onSettingsChange, link, controlRef }: Props) {
  const [state, setState] = useState<{ pages?: PDFPageProxy[]; ratios?: number[]; error?: 'password' | 'broken' }>({})
  const [zoom, setZoom] = useState(() => clampZoom(Number(settings?.zoom) || 1))
  const [stop, setStop] = useState(settings?.stop)
  const [follow, setFollow] = useState(settings?.follow !== false)
  const [placingStop, setPlacingStop] = useState(false)
  const placing = link?.placing !== undefined ? link.placing : placingStop ? 'stop' : undefined
  const lastManual = useRef(-Infinity) // dernier défilement à la main (doigt, souris, clavier)
  const pinching = useRef(false)
  const save = () => onSettingsChange?.({ zoom, stop, follow: follow ? undefined : false })
  // Enregistré à chaque changement, en fin de geste pour le pincement.
  useEffect(() => {
    if (!pinching.current) save()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, stop, follow])
  const [view, setView] = useState({ width: 0, height: 0, top: 0, scrollHeight: 0 })
  const [message, setMessage] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const anchor = useRef<Anchor>({ point: { page: 0, at: 0 }, ay: pageGap, ax: 0, xAt: 0 })

  const { pages, ratios = [], error } = state
  const pageWidth = Math.max(0, view.width - 2 * pageGap) * zoom
  const layout = layoutPages(ratios, pageWidth)
  const layoutRef = useRef(layout)
  const zoomRef = useRef(zoom)
  const saveRef = useRef(save)
  const zoomToRef = useRef(zoomTo)
  const keyRef = useRef(onKey)
  const escapeRef = useRef(onEscape)
  // Dernières valeurs pour les écouteurs posés une seule fois.
  useLayoutEffect(() => {
    layoutRef.current = layout
    zoomRef.current = zoom
    saveRef.current = save
    zoomToRef.current = zoomTo
    keyRef.current = onKey
    escapeRef.current = onEscape
    if (controlRef) controlRef.current = { show }
  })
  // Effet de mise en page : nettoyé avant que la tablature suivante (autre PDF) ne pose le sien.
  useLayoutEffect(
    () => () => {
      if (controlRef) controlRef.current = null
    },
    [controlRef],
  )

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

  // Ouverture au marque-page « Arrêté ici », une fois les pages posées.
  const opened = useRef(false)
  useLayoutEffect(() => {
    if (!pages || opened.current) return
    opened.current = true
    if (validPoint(stop, pages.length)) scrollTo(stop, 'auto')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages])

  // Met le point au tiers haut de la vue, d'après la page réellement affichée.
  function scrollTo(point: TabPoint, behavior: ScrollBehavior = smooth()) {
    const el = scrollRef.current
    const page = el?.querySelectorAll('.pdf-page')[point.page]
    if (!el || !page) return
    const r = page.getBoundingClientRect()
    const view = el.getBoundingClientRect()
    // Zoomé : la mesure visée revient aussi au milieu de la largeur.
    const left = point.x === undefined ? el.scrollLeft : Math.max(0, el.scrollLeft + r.left - view.left + point.x * r.width - el.clientWidth / 2)
    el.scrollTo({ top: scrollTarget(el.scrollTop, r.top - view.top, r.height, point.at, el.clientHeight), left, behavior })
  }

  function show(i: number, auto = false) {
    if (!link || !pages) return
    const point = link.markers[i]?.tabs?.[link.file]
    if (!validPoint(point, pages.length)) return
    if (auto && (!follow || performance.now() - lastManual.current < 5000)) return
    scrollTo(point)
  }

  function placeAt(page: number, event: MouseEvent<HTMLDivElement>) {
    if (placing === undefined) return
    const r = event.currentTarget.getBoundingClientRect()
    const point = { ...pointIn(page, event.clientY, r.top, r.height), x: ratio(event.clientX, r.left, r.width) }
    if (placing === 'stop') {
      setStop(point)
      setPlacingStop(false)
      setMessage(`Arrêté ici, page ${page + 1}.`)
    } else {
      setPlacingStop(false)
      link!.onPlace(placing, point)
      setMessage(`Repère ${placing + 1} placé page ${page + 1}.`)
    }
  }
  function removePlaced() {
    if (placing === 'stop') {
      setStop(undefined)
      setPlacingStop(false)
      setMessage('Marque-page retiré.')
    } else if (placing !== undefined) {
      setPlacingStop(false)
      link!.onPlace(placing, undefined)
      setMessage(`Repère ${placing + 1} retiré de la tablature.`)
    }
  }
  function cancelPlacing() {
    setPlacingStop(false)
    if (placing !== 'stop') link?.onCancel()
  }
  // Échap annule le placement avant que l'écran du morceau ne l'interprète comme un retour à la liste.
  function onEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape' || placing === undefined) return
    event.preventDefault()
    event.stopPropagation()
    cancelPlacing()
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => escapeRef.current(e)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  // Touche I : marque-page à la ligne du haut de la vue, sans viser.
  function stopHere() {
    const el = scrollRef.current
    const list = el?.querySelectorAll('.pdf-page')
    if (!el || !list?.length) return
    const top = el.getBoundingClientRect().top + 24
    const i = Math.max(0, Array.from(list).findLastIndex((p) => p.getBoundingClientRect().top <= top))
    const r = list[i].getBoundingClientRect()
    setStop(pointIn(i, top, r.top, r.height))
    setMessage(`Arrêté ici, page ${i + 1}.`)
  }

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
    lastManual.current = performance.now()
    const behavior = smooth()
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
      saveRef.current()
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
    else if (event.key.toLowerCase() === 'i' && pages && !event.repeat) stopHere()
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
  const manual = () => (lastManual.current = performance.now())
  const placingText =
    placing === 'stop'
      ? 'Touchez l’endroit où vous vous êtes arrêté.'
      : placing !== undefined && link?.markers[placing]
        ? `Touchez la tablature à l’endroit du repère ${placing + 1} « ${markerName(link.markers[placing])} ».`
        : ''
  const placed = placing === 'stop' ? !!stop : placing !== undefined && !!link?.markers[placing]?.tabs?.[link.file]
  const hasFlags = !!link?.markers.some((m) => m.tabs?.[link.file])
  function toggleStopPlacing() {
    if (placing === 'stop') return setPlacingStop(false)
    if (link?.placing !== undefined) link.onCancel()
    setPlacingStop(true)
  }

  return (
    <div className={`pdf${placing !== undefined ? ' placing' : ''}`}>
      {placingText && (
        <div className="pdf-placing" role="status">
          <p>{placingText}</p>
          {placed && (
            <button className="text-button" onClick={removePlaced}>
              Retirer
            </button>
          )}
          <button className="text-button" onClick={cancelPlacing}>
            Annuler
          </button>
        </div>
      )}
      <div className="pdf-scroll" ref={scrollRef} tabIndex={0} aria-label="Tablature" onScroll={onScroll} onWheel={manual} onTouchStart={manual} onPointerDown={manual}>
        {pages ? (
          <div className="pdf-pages">
            {pages.map((p, i) => (
              <Page key={i} page={p} width={pageWidth} height={layout.heights[i]} draw={i >= first && i <= last} label={`Page ${i + 1} sur ${count}`} onClick={placing !== undefined ? (e) => placeAt(i, e) : undefined}>
                {link?.markers.map((m, j) => {
                  const point = m.tabs?.[link.file]
                  return (
                    point?.page === i && (
                      <button
                        key={j}
                        className={`pdf-flag${point.x === undefined ? '' : ' at-point'}`}
                        aria-current={j === link.current || undefined}
                        aria-label={`Repère ${j + 1}, ${markerName(m)}, page ${i + 1}`}
                        title={`Aller au repère ${j + 1} dans la vidéo`}
                        style={at(point)}
                        onClick={() => link.onMarkerClick(j)}
                      >
                        <span>{j + 1}</span>
                      </button>
                    )
                  )
                })}
                {stop?.page === i && <span className={`pdf-stop${stop.x === undefined ? '' : ' at-point'}`} role="img" aria-label={`Arrêté ici, page ${i + 1}`} title="Arrêté ici (I)" style={at(stop)} />}
              </Page>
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
        <button className="pdf-extra pdf-stop-button" aria-label="Marque-page Arrêté ici" title="Arrêté ici : touchez ensuite la tablature (I)" aria-keyshortcuts="I" aria-pressed={placing === 'stop'} disabled={!pages} onClick={toggleStopPlacing}>
          <Icon>
            <path d="M6 3h12v18l-6-4-6 4z" fill={stop ? 'currentColor' : 'none'} />
          </Icon>
        </button>
        {hasFlags && (
          <button
            className="pdf-extra"
            aria-label="Suivre la vidéo"
            title="Suivre la vidéo : la tablature va au repère atteint"
            aria-pressed={follow}
            onClick={() => {
              setFollow(!follow)
              setMessage(follow ? 'Suivi de la vidéo désactivé.' : 'Suivi de la vidéo activé.')
            }}
          >
            <Icon>
              <path d="M9 15 15 9M10 6l1-1a5 5 0 0 1 7 7l-1 1M14 18l-1 1a5 5 0 0 1-7-7l1-1" />
            </Icon>
          </button>
        )}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {message}
      </p>
    </div>
  )
}
