// Aperçu au survol (Mac, 1 s) ou à l'appui long (iPad, 0,5 s) : la vidéo du morceau joue avec le son dans une bulle.
// Safari refuse le son sans geste : la vidéo repart alors muette, et sur iPad le son revient au relâchement du doigt.
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { placeBubble, previewSource, type Box, type Song, type Source } from './library.ts'
import { readSongFile } from './storage.ts'

// Zones sûres résolues en pixels par une sonde (env() ne se lit pas directement en JavaScript).
function safeInsets(): Box {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  document.body.append(probe)
  const s = getComputedStyle(probe)
  const box = { top: parseFloat(s.paddingTop) || 0, right: parseFloat(s.paddingRight) || 0, bottom: parseFloat(s.paddingBottom) || 0, left: parseFloat(s.paddingLeft) || 0 }
  probe.remove()
  return box
}

interface Open {
  song: Song
  source: Source
  touch: boolean
  card: HTMLElement
}

// Gestes de l'aperçu, à brancher sur chaque carte. `open` est appelé quand on touche l'aperçu (iPad).
export function usePreview(open: (song: Song) => void) {
  const [preview, setPreview] = useState<Open | null>(null)
  const timer = useRef(0)
  const origin = useRef({ x: 0, y: 0 })
  const skipUntil = useRef(0) // le clic du relâchement d'un appui long est ignoré jusque-là
  const close = useCallback(() => setPreview(null), [])
  const cancel = () => clearTimeout(timer.current)

  function start(song: Song, event: PointerEvent<HTMLElement>) {
    cancel()
    skipUntil.current = 0
    origin.current = { x: event.clientX, y: event.clientY }
    const touch = event.pointerType !== 'mouse'
    const card = event.currentTarget.closest('li')!
    timer.current = window.setTimeout(() => {
      let blocked = !!document.querySelector('dialog[open]')
      try {
        blocked ||= !!document.querySelector(':popover-open')
      } catch {
        // sélecteur inconnu : pas de menu ouvert possible
      }
      const source = previewSource(song, navigator.onLine)
      if (!card.isConnected || blocked || !source) return
      if (touch) skipUntil.current = Infinity // fixé au relâchement
      setPreview({ song, source, touch, card })
    }, touch ? 500 : 1000)
  }

  useEffect(() => {
    if (!preview) return
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && close()
    const onHidden = () => document.hidden && close()
    const listeners: [EventTarget, string, EventListener][] = [
      [window, 'scroll', close],
      [window, 'blur', close],
      [window, 'keydown', onKey as EventListener],
      [document, 'visibilitychange', onHidden],
    ]
    if (!preview.touch) listeners.push([window, 'click', close]) // sur iPad, le fond reçoit le toucher
    for (const [target, type, fn] of listeners) target.addEventListener(type, fn, true)
    return () => listeners.forEach(([target, type, fn]) => target.removeEventListener(type, fn, true))
  }, [preview, close])

  useEffect(() => cancel, [])

  // Props de la carte (`li`) et de son bouton `.song`.
  const bind = (song: Song) => ({
    card: {
      className: preview?.touch && preview.song.id === song.id ? 'lifted' : undefined,
      onClick: close, // tout toucher dans la carte soulevée ferme l'aperçu
      onPointerLeave: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') {
          cancel()
          close()
        }
      },
    },
    song: {
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const moved = Math.hypot(e.clientX - origin.current.x, e.clientY - origin.current.y)
        if (e.pointerType === 'mouse') {
          if (!preview && (moved > 4 || !timer.current)) start(song, e)
        } else if (moved > 10) cancel()
      },
      onPointerLeave: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') cancel()
        timer.current = 0
      },
      onPointerDown: (e: PointerEvent<HTMLElement>) => e.pointerType !== 'mouse' && start(song, e),
      onPointerUp: (e: PointerEvent) => {
        if (e.pointerType === 'mouse') return
        cancel()
        if (skipUntil.current !== Infinity) return
        skipUntil.current = Date.now() + 500
        // Le relâchement est un geste pour Safari : on peut rendre le son à la vidéo.
        const video = document.querySelector<HTMLVideoElement>('.preview video')
        if (video) {
          video.muted = false
          playWithSound(video)
        }
      },
      onPointerCancel: cancel,
      onContextMenu: (e: { preventDefault(): void }) => e.preventDefault(),
      onClick: (e: { stopPropagation(): void }) => {
        const skip = Date.now() < skipUntil.current // relâchement d'un appui long : l'aperçu reste ouvert
        skipUntil.current = 0
        if (skip) return e.stopPropagation()
        cancel()
        close()
        open(song)
      },
    },
  })

  const bubble = preview && (
    <Preview key={preview.song.id} {...preview} onClose={close} onOpen={() => (close(), open(preview.song))} />
  )
  return { bind, bubble }
}

// Lecture avec le son ; si Safari la refuse (pas de geste), lecture muette.
function playWithSound(video: HTMLVideoElement | null) {
  video?.play().catch(() => {
    video.muted = true
    video.play().catch(() => {})
  })
}

// oxlint-disable-next-line react/only-export-components -- composant interne au crochet usePreview
function Preview({ song, source, touch, card, onClose, onOpen }: Open & { onClose: () => void; onOpen: () => void }) {
  const [url, setUrl] = useState<string>()
  const [ready, setReady] = useState(false)
  const [place] = useState(() => {
    const style = getComputedStyle(document.documentElement)
    const pageX = parseFloat(style.getPropertyValue('--page-x')) || 20
    const inset = safeInsets()
    const view = { width: innerWidth, height: innerHeight }
    const width = touch ? Math.min(480, view.width - 2 * pageX - inset.left - inset.right) : 320
    const height = (width * 9) / 16
    return { width, height, ...placeBubble(card.getBoundingClientRect(), width, height, touch ? 12 : 8, view, inset, pageX) }
  })

  useEffect(() => {
    if (!('file' in source)) return
    let active = true
    let blobUrl: string | undefined
    readSongFile(song, source.file).then(
      (data) => {
        if (!active) return
        const type = song.files.find((f) => f.name === source.file)?.type
        blobUrl = URL.createObjectURL(data.type || !type ? data : data.slice(0, data.size, type))
        setUrl(blobUrl)
      },
      () => active && onClose(),
    )
    return () => {
      active = false
      if (blobUrl) URL.revokeObjectURL(blobUrl)
    }
  }, [song, source, onClose])

  // Rien après 5 s : fermeture silencieuse.
  useEffect(() => {
    if (ready) return
    const id = setTimeout(onClose, 5000)
    return () => clearTimeout(id)
  }, [ready, onClose])

  const media =
    'file' in source ? (
      url && (
        <video
          src={`${url}#t=${source.start}`}
          ref={playWithSound}
          playsInline
          loop
          className={ready ? 'ready' : undefined}
          onPlaying={() => setReady(true)}
          onError={onClose}
        />
      )
    ) : (
      <iframe
        title="Aperçu de la vidéo"
        tabIndex={-1}
        allow="autoplay"
        className={ready ? 'ready' : undefined}
        onLoad={() => setReady(true)}
        src={`https://www.youtube-nocookie.com/embed/${source.youtube}?autoplay=1&mute=${touch ? 1 : 0}&controls=0&loop=1&playlist=${source.youtube}&playsinline=1&disablekb=1&start=${source.start}`}
      />
    )

  return (
    <>
      {/* La bulle est inerte : le fond reçoit le toucher, qui ouvre le morceau s'il tombe sur la bulle. */}
      {touch && (
        <div
          className="preview-backdrop"
          onClick={(e) => {
            const inside = e.clientX >= place.left && e.clientX <= place.left + place.width && e.clientY >= place.top && e.clientY <= place.top + place.height
            if (inside) onOpen()
            else onClose()
          }}
        />
      )}
      <div
        className="preview"
        aria-hidden="true"
        inert
        style={{ left: place.left, top: place.top, width: place.width, height: place.height }}
      >
        {media}
      </div>
    </>
  )
}
