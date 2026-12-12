// Écran d'un morceau : vidéo et tablature côte à côte (ou l'une sous l'autre), séparation réglable.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { clampSplit, fileKind, keySplit, maxSplit, minSplit, tabLabels, type Song, type StoredFile } from './library.ts'
import { readSongFile } from './storage.ts'

const defaultSplit = { side: 50, stacked: 40 }
type Layout = keyof typeof defaultSplit

const storedSplit = (layout: Layout) =>
  clampSplit(Number(localStorage.getItem(`split-${layout}`)) || defaultSplit[layout])

const missingText = 'Fichier introuvable sur cet appareil. Réimportez le dossier Guitare.'

// URL d'un fichier du morceau, libérée quand le fichier change ou que l'écran se ferme.
function useFileUrl(song: Song, file: StoredFile | undefined) {
  const [state, setState] = useState<{ file?: StoredFile; url?: string; missing?: boolean }>({})
  useEffect(() => {
    if (!file) return
    let active = true
    let url: string | undefined
    readSongFile(song, file.name).then(
      (data) => {
        if (!active) return
        // Un blob sans type MIME peut être refusé par le lecteur vidéo : on reprend le type noté à l'import.
        url = URL.createObjectURL(data.type || !file.type ? data : data.slice(0, data.size, file.type))
        setState({ file, url })
      },
      () => active && setState({ file, missing: true }),
    )
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [song, file])
  return state.file === file ? state : {}
}

function Placeholder({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="placeholder">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        {icon}
      </svg>
      <p className="placeholder-title">{title}</p>
      {children}
    </div>
  )
}

function VideoPane({ song, file }: { song: Song; file: StoredFile }) {
  const { url, missing } = useFileUrl(song, file)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  if (missing || status === 'error') {
    return (
      <p className="pane-message" role="alert">
        {missing ? missingText : 'Cette vidéo ne peut pas être lue sur cet appareil.'}
      </p>
    )
  }
  return (
    <>
      {url && (
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          onLoadedMetadata={() => setStatus('ready')}
          onError={() => setStatus('error')}
        />
      )}
      {status === 'loading' && <p className="pane-message loading">Chargement…</p>}
    </>
  )
}

function TabPane({ song, file }: { song: Song; file: StoredFile }) {
  const { missing } = useFileUrl(song, file)
  if (missing) return <p className="pane-message" role="alert">{missingText}</p>
  const kind = fileKind(file.name) === 'pdf' ? 'PDF' : 'Guitar Pro'
  return (
    <Placeholder
      title={file.name}
      icon={
        <>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h6" />
        </>
      }
    >
      <p className="secondary">Affichage des tablatures {kind} bientôt disponible.</p>
    </Placeholder>
  )
}

export default function SongView({ song, onBack }: { song: Song; onBack: () => void }) {
  const tabs = song.files.filter((f) => fileKind(f.name) !== 'video')
  const video = song.files.find((f) => fileKind(f.name) === 'video')
  const labels = tabLabels(song.name, tabs.map((t) => t.name))
  const [tabIndex, setTabIndex] = useState(0)
  const tab = tabs[tabIndex]
  const hasVideo = !!video || !!song.youtubeUrl

  const [stacked, setStacked] = useState(false)
  const layout: Layout = stacked ? 'stacked' : 'side'
  const [splits, setSplits] = useState(() => ({ side: storedSplit('side'), stacked: storedSplit('stacked') }))
  const split = splits[layout]
  const [dragging, setDragging] = useState(false)
  const lastDown = useRef(-Infinity)
  const panesRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    titleRef.current?.focus()
    const previous = document.title
    document.title = song.artist ? `${song.name} – ${song.artist}` : song.name
    return () => {
      document.title = previous
    }
  }, [song])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const fullscreen =
        document.fullscreenElement ??
        (document as { webkitFullscreenElement?: Element }).webkitFullscreenElement ??
        // Plein écran natif de la vidéo sur Safari (bouton du lecteur) : invisible pour document.fullscreenElement.
        (document.querySelector('video') as { webkitDisplayingFullscreen?: boolean } | null)?.webkitDisplayingFullscreen
      if ((event.metaKey && event.key === '[') || (event.key === 'Escape' && !fullscreen)) {
        event.preventDefault()
        onBack()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack])

  // Côte à côte ou l'une sous l'autre selon les proportions de la zone (Split View, fenêtre étroite).
  useEffect(() => {
    const panes = panesRef.current
    if (!panes || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setStacked(entry.contentRect.height > entry.contentRect.width))
    observer.observe(panes)
    return () => observer.disconnect()
  }, [])

  const setSplit = (value: number) => setSplits((s) => ({ ...s, [layout]: value }))
  // Enregistré en fin de geste seulement, pas à chaque mouvement.
  const saveSplit = (value: number) => localStorage.setItem(`split-${layout}`, String(value))

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0) return
    // Double toucher ou double clic : position par défaut.
    if (event.timeStamp - lastDown.current < 300) {
      lastDown.current = -Infinity
      setSplit(defaultSplit[layout])
      return saveSplit(defaultSplit[layout])
    }
    lastDown.current = event.timeStamp
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    const r = panesRef.current!.getBoundingClientRect()
    setSplit(clampSplit(stacked ? ((event.clientY - r.top) / r.height) * 100 : ((event.clientX - r.left) / r.width) * 100))
  }

  const videoPane = video ? (
    <div className="pane video-pane">
      <VideoPane song={song} file={video} />
    </div>
  ) : (
    song.youtubeUrl && (
      <div className="pane">
        <Placeholder
          title="Vidéo YouTube"
          icon={
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M10 8.5v7l5.5-3.5z" />
            </>
          }
        >
          <a href={song.youtubeUrl} target="_blank" rel="noreferrer" className="link">
            Ouvrir dans YouTube
          </a>
          <p className="secondary">Lecture dans l’appli bientôt disponible.</p>
        </Placeholder>
      </div>
    )
  )

  return (
    <div className="song-screen">
      <header className="bar song-bar">
        <button className="text-button back-button" onClick={onBack}>
          <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 2 2 10l8 8" />
          </svg>
          Morceaux
        </button>
        <h1 className="song-title" tabIndex={-1} ref={titleRef}>
          {song.name}
          {song.artist && <span className="secondary"> · {song.artist}</span>}
        </h1>
        {tabs.length > 1 && (
          <>
            {tabs.length <= 3 && (
              <div className="segmented" role="radiogroup" aria-label="Tablature">
                {tabs.map((t, i) => (
                  <label key={t.name} title={t.name}>
                    <input type="radio" name="tab" checked={i === tabIndex} onChange={() => setTabIndex(i)} />
                    <span>{labels[i]}</span>
                  </label>
                ))}
              </div>
            )}
            <select
              className="tab-select"
              aria-label="Tablature"
              value={tabIndex}
              onChange={(e) => setTabIndex(Number(e.target.value))}
            >
              {tabs.map((t, i) => (
                <option key={t.name} value={i} title={t.name}>
                  {labels[i]}
                </option>
              ))}
            </select>
          </>
        )}
      </header>

      {!tab && !hasVideo ? (
        <main className="empty column">
          <h2>Ce morceau ne contient ni tablature ni vidéo.</h2>
          <p className="secondary">Ajoutez des fichiers dans son dossier iCloud Drive, puis réimportez le dossier Guitare.</p>
          <button className="filled-button" onClick={onBack}>
            Retour aux morceaux
          </button>
        </main>
      ) : (
        <main
          ref={panesRef}
          className={`panes${stacked ? ' stacked' : ''}${tab && hasVideo ? '' : ' single'}${dragging ? ' dragging' : ''}`}
          style={{ '--split': `${split}%` } as CSSProperties}
        >
          {videoPane}
          {tab && hasVideo && (
            <div
              className="separator"
              role="separator"
              tabIndex={0}
              aria-label="Séparation entre la vidéo et la tablature"
              aria-orientation={stacked ? 'horizontal' : 'vertical'}
              aria-valuenow={split}
              aria-valuemin={minSplit}
              aria-valuemax={maxSplit}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => {
                if (!dragging) return
                setDragging(false)
                saveSplit(split)
              }}
              onPointerCancel={() => setDragging(false)}
              onKeyDown={(event) => {
                const value = keySplit(event.key, split, defaultSplit[layout])
                if (value === undefined) return
                event.preventDefault()
                setSplit(value)
                saveSplit(value)
              }}
            />
          )}
          {tab && (
            <div className="pane tab-pane">
              <TabPane song={song} file={tab} />
            </div>
          )}
        </main>
      )}
    </div>
  )
}
