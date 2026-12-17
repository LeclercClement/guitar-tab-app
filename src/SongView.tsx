// Écran d'un morceau : vidéo et tablature côte à côte (ou l'une sous l'autre), séparation réglable.
import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { clampSplit, dueLabel, statusLabel, type Status, playedLabel, fileKind, keySplit, maxSplit, minSplit, tabLabels, youtubeSettingsKey, type Song, type StoredFile } from './library.ts'
import { placeOnTab, type Marker } from './player.ts'
import type { PdfControl, PdfLink, PdfSettings } from './PdfViewer.tsx'
import { readSongFile, setAgain, setPlayed, updateSong } from './storage.ts'
import Metronome from './Metronome.tsx'
import { usePracticeLog } from './practice.ts'
import { storedMetronome, type MetronomeSettings } from './metronome.ts'
import VideoPlayer, { type PlayerControl } from './VideoPlayer.tsx'
import { parseYouTube, youtubeError } from './youtube.ts'

const statuses: Status[] = [undefined, 'learning', 'done', 'later']
const defaultSplit = { side: 50, stacked: 40 }
type Layout = keyof typeof defaultSplit

const storedSplit = (song: Song, layout: Layout) => clampSplit(Number(song.split?.[layout]) || defaultSplit[layout])

// Réglages d'un lecteur, rangés par fichier dans le morceau. Une valeur identique n'est pas réécrite ;
// un échec d'écriture est silencieux (les réglages restent valables pendant la séance).
const saveSettings = (song: Song, file: string) => (value: object) => {
  if (JSON.stringify(song.settings?.[file]) === JSON.stringify(value)) return
  updateSong(song, (stored) => ({ settings: { ...stored.settings, [file]: value } })).catch(() => {})
}

const PdfViewer = lazy(() => import('./PdfViewer.tsx'))
const GpPlayer = lazy(() => import('./GpPlayer.tsx'))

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

// Repères partagés avec la tablature et liaison avec elle (fiche reperes-pdf).
type VideoLink = Pick<ComponentProps<typeof VideoPlayer>, 'markers' | 'onMarkersChange' | 'controlRef' | 'onMarkerJump' | 'onSectionChange' | 'onPlaceMarker' | 'placedOn'>

function VideoPane({ song, file, link }: { song: Song; file: StoredFile; link: VideoLink }) {
  const { url, missing } = useFileUrl(song, file)
  const [error, setError] = useState(false)
  if (missing || error) {
    return (
      <p className="pane-message" role="alert">
        {missing ? missingText : 'Cette vidéo ne peut pas être lue sur cet appareil.'}
      </p>
    )
  }
  return (
    <VideoPlayer
      src={url}
      onError={() => setError(true)}
      settings={song.settings?.[file.name]}
      onSettingsChange={saveSettings(song, file.name)}
      {...link}
    />
  )
}

// Titre et message de chaque erreur YouTube (voir youtubeError).
const youtubeErrors: Record<string, [string, string]> = {
  offline: ['Hors connexion', 'La vidéo YouTube a besoin d’Internet. Elle se chargera dès le retour de la connexion.'],
  invalid: ['Lien YouTube invalide', 'Vérifiez le lien dans youtube.txt, puis réimportez le dossier.'],
  100: ['Vidéo introuvable', 'Elle a peut-être été supprimée ou rendue privée.'],
  101: ['Lecture impossible dans l’appli', 'Le propriétaire de cette vidéo n’autorise sa lecture que sur YouTube.'],
  other: ['Lecture impossible', 'YouTube n’a pas pu lire cette vidéo.'],
}
// Ajoute la position courante (t=<secondes>) au lien.
function linkAt(link: string, seconds: number) {
  try {
    const url = new URL(link)
    url.searchParams.set('t', `${Math.floor(seconds)}`)
    return url.href
  } catch {
    return link
  }
}

function YouTubePane({ song, youtube, error, onError, link }: { song: Song; youtube?: { id: string; start: number }; error?: string; onError: (e?: string) => void; link: VideoLink }) {
  const [attempt, setAttempt] = useState(0)
  const failure = !youtube ? 'invalid' : error
  const retry = useCallback(() => {
    onError(undefined)
    setAttempt((a) => a + 1)
  }, [onError])
  // Nouvel essai automatique au retour de la connexion.
  useEffect(() => {
    if (failure !== 'offline') return
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [failure, retry])
  if (failure) {
    const [title, text] = youtubeErrors[failure]
    return (
      <Placeholder
        title={title}
        icon={
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v6M12 16.5v.5" />
          </>
        }
      >
        <p className="secondary" role="alert">
          {text}
        </p>
        {failure === 'offline' ? (
          <button className="text-button" onClick={retry}>
            Réessayer
          </button>
        ) : (
          failure !== 'invalid' && (
            <a href={song.youtubeUrl} target="_blank" rel="noreferrer" className="link">
              Ouvrir dans YouTube
            </a>
          )
        )}
      </Placeholder>
    )
  }
  return (
    <VideoPlayer
      key={attempt}
      youtube={youtube}
      onError={(code) => onError(youtubeError(code ?? 5))}
      settings={song.settings?.[youtubeSettingsKey]}
      onSettingsChange={saveSettings(song, youtubeSettingsKey)}
      {...link}
    />
  )
}

const docIcon = (
  <>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5M9 13h6M9 17h6" />
  </>
)
const gpErrors = {
  unreadable: ['Fichier Guitar Pro illisible', "Ce fichier est peut-être endommagé ou d'une version non prise en charge (Guitar Pro 3 à 8). Ouvrez-le dans Guitar Pro pour vérifier."],
  empty: ['Partition vide', 'Ce fichier ne contient aucune piste.'],
}

function TabPane({ song, file, hasVideo, link, pdfControl }: { song: Song; file: StoredFile; hasVideo: boolean; link?: PdfLink; pdfControl: { current: PdfControl | null } }) {
  const { url, missing } = useFileUrl(song, file)
  const [gpError, setGpError] = useState<{ url: string; kind: keyof typeof gpErrors }>()
  const save = saveSettings(song, file.name)
  if (missing) return <p className="pane-message" role="alert">{missingText}</p>
  const loading = <p className="loading">Chargement…</p>
  if (!url) return loading
  if (gpError?.url === url) {
    const [title, text] = gpErrors[gpError.kind]
    return (
      <Placeholder title={title} icon={docIcon}>
        <p className="secondary" role="alert">
          {text}
        </p>
      </Placeholder>
    )
  }
  return (
    <Suspense fallback={loading}>
      {fileKind(file.name) === 'pdf' ? (
        <PdfViewer key={url} url={url} pageKeys={!hasVideo} settings={song.settings?.[file.name] as PdfSettings} onSettingsChange={save} link={link} controlRef={pdfControl} />
      ) : (
        <GpPlayer key={url} url={url} onError={(kind) => setGpError({ url, kind })} settings={song.settings?.[file.name]} onSettingsChange={save} />
      )}
    </Suspense>
  )
}

// Rond d'état au trait : vide, à moitié plein, plein avec une coche, horloge (plus tard). La forme change, pas seulement la couleur.
export function StatusIcon({ status, size }: { status: Song['status']; size: number }) {
  const maskId = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      {status === 'done' && (
        // La coche est découpée dans le rond : elle prend la couleur du fond, en clair comme en sombre.
        <mask id={maskId}>
          <rect width="22" height="22" fill="#fff" />
          <path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke="#000" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      )}
      <circle cx="11" cy="11" r="10" fill={status === 'done' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" mask={status === 'done' ? `url(#${maskId})` : undefined} />
      {status === 'learning' && <path d="M11 1a10 10 0 0 1 0 20z" fill="currentColor" />}
      {status === 'later' && <path d="M11 6v5l3.5 2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

// Pastille d'état qui ouvre une bulle de 4 choix, sur la carte de la bibliothèque et dans la barre du morceau
// (fiche etat-morceau). onChoose enregistre et rejette en cas d'échec : la bulle reste ouverte avec l'erreur.
export function StatusMenu({ status, onChoose, id, shortcut, className = '' }: { status: Status; onChoose: (next: Status) => Promise<void>; id?: string; shortcut?: string; className?: string }) {
  const ownId = useId()
  const menuId = id ?? ownId
  const anchor = { '--anchor': `--status-${menuId.replace(/[^\w-]/g, '')}` } as CSSProperties // une ancre par pastille
  const button = useRef<HTMLButtonElement>(null)
  const [error, setError] = useState(false)
  const close = () => document.getElementById(menuId)?.hidePopover?.()
  async function choose(next: Status) {
    setError(false)
    if (next === status) return close()
    try {
      await onChoose(next)
      close()
      button.current?.focus() // ouverte par la touche E, la bulle ne rend pas le focus d'elle-même
    } catch {
      setError(true)
    }
  }
  return (
    <>
      <button
        ref={button}
        className={`status ${className}`}
        style={anchor}
        data-status={status ?? 'todo'}
        popoverTarget={menuId}
        aria-label={`État : ${statusLabel(status)}`}
        aria-haspopup="dialog"
        aria-keyshortcuts={shortcut}
        title={`État : ${statusLabel(status)}${shortcut ? ` (${shortcut})` : ''}`}
      >
        <span className="status-pill">
          <StatusIcon status={status} size={14} />
          <span className="status-label">{statusLabel(status)}</span>
        </span>
      </button>
      <div
        id={menuId}
        popover="auto"
        className="menu status-popover"
        style={anchor}
        role="dialog"
        aria-label="État du morceau"
        onBeforeToggle={(e) => {
          if ((e.nativeEvent as ToggleEvent).newState !== 'open') return setError(false)
          // Safari sans ancrage CSS (iPadOS 18) : placée avant l'affichage, sous la pastille ou au-dessus en bas d'écran
          // (bulle de 240 × 200 pt environ), et fermée au premier défilement puisqu'elle ne suit pas sa carte.
          if (typeof CSS === 'undefined' || CSS.supports?.('position-area: bottom') || !button.current) return
          const r = button.current.getBoundingClientRect()
          e.currentTarget.style.top = `${r.bottom + 208 > innerHeight ? r.top - 208 : r.bottom + 8}px`
          e.currentTarget.style.left = `${Math.max(8, Math.min(r.left, innerWidth - 248))}px`
          addEventListener('scroll', close, { once: true, capture: true })
        }}
      >
        <div
          role="radiogroup"
          aria-label="État"
          onKeyDown={(e) => {
            // ↑ / ↓ déplacent le focus sans choisir ; Entrée valide l'état visé (Espace passe par le clic natif).
            const radios = [...e.currentTarget.querySelectorAll('input')]
            const i = radios.indexOf(e.target as HTMLInputElement)
            if (i < 0) return
            const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
            if (step) radios[(i + step + radios.length) % radios.length].focus()
            else if (e.key === 'Enter') choose(statuses[i])
            else return
            e.preventDefault()
          }}
        >
          {statuses.map((value) => (
            <label key={value ?? 'todo'} className="menu-item status-option">
              <input type="radio" className="visually-hidden" name={menuId} checked={status === value} readOnly onClick={() => choose(value)} />
              <StatusIcon status={value} size={16} />
              <span>{statusLabel(value)}</span>
              {status === value && (
                <svg className="status-check" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M2 7.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="status-error">
            L’état du morceau n’a pas pu être enregistré.
          </p>
        )}
      </div>
    </>
  )
}

// Flèche qui revient sur elle-même : « À revoir ».
export const AgainIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4.5h4.5" />
  </svg>
)

export default function SongView({ song, onBack }: { song: Song; onBack: () => void }) {
  usePracticeLog(song)
  const tabs = song.files.filter((f) => fileKind(f.name) !== 'video')
  const video = song.files.find((f) => fileKind(f.name) === 'video')
  const labels = tabLabels(song.name, tabs.map((t) => t.name))
  const [tabIndex, setTabIndexState] = useState(() => Math.max(0, tabs.findIndex((t) => t.name === song.tab)))
  const setTabIndex = (i: number) => {
    setTabIndexState(i)
    setPlacing(undefined)
    updateSong(song, () => ({ tab: tabs[i].name })).catch(() => {})
  }
  const tab = tabs[tabIndex]
  const [metronome, setMetronomeState] = useState(() => storedMetronome(song.metronome))
  const setMetronome = (value: MetronomeSettings) => {
    setMetronomeState(value)
    updateSong(song, () => ({ metronome: value })).catch(() => {})
  }
  // Case « Joué » (morceaux terminés seulement) : cochée si la dernière lecture date d'aujourd'hui.
  // « À revoir » à côté, une fois cochée : la boîte de répétition espacée retombe à 0.
  const [played, setPlayedState] = useState<Pick<Song, 'playedAt' | 'box'>>({ playedAt: song.playedAt, box: song.box })
  const [now] = useState(Date.now)
  const playedToday = played.playedAt !== undefined && playedLabel(played.playedAt, now) === 'Joué aujourd’hui'
  const again = playedToday && played.box === 0
  const [announce, setAnnounce] = useState('')
  // État du morceau (fiche etat-morceau) : gardé ici pour redessiner tout de suite, et recalé quand la liste
  // relit les morceaux (synchro reçue pendant que l'écran est ouvert).
  const [status, setStatusState] = useState(song.status)
  const [shownSong, setShownSong] = useState(song)
  if (shownSong !== song) {
    setShownSong(song)
    setStatusState(song.status)
  }
  const statusMenu = useId()
  const togglePlayed = useCallback(
    async (check: boolean, revise?: boolean) => {
      const previous = played // setPlayed et setAgain mettent aussi à jour `song`, le morceau de la liste
      setPlayedState(revise === undefined ? { playedAt: check ? Date.now() : undefined, box: check ? previous.box : undefined } : { ...previous, box: revise ? 0 : 1 })
      try {
        const saved = revise === undefined ? await setPlayed(song, check) : await setAgain(song, revise)
        setPlayedState(saved)
        setAnnounce(check ? `${song.name} : ${revise ? 'à revoir' : 'joué'}, ${dueLabel({ ...song, ...saved }).toLowerCase()}.` : `${song.name} : date précédente remise.`)
      } catch {
        setPlayedState(previous)
        setAnnounce('La date de lecture n’a pas pu être enregistrée.')
      }
    },
    [song, played],
  )
  const hasVideo = !!video || !!song.youtubeUrl
  const youtube = useMemo(() => (song.youtubeUrl ? parseYouTube(song.youtubeUrl) : undefined), [song.youtubeUrl])
  const [youtubeFailure, setYoutubeFailure] = useState(() => (navigator.onLine === false ? 'offline' : undefined))
  const playerControl = useRef<PlayerControl>(null)
  const showYouTube = !video && !!youtube && !youtubeFailure

  // Repères de la vidéo, partagés avec la tablature PDF : placer l'un, toucher un drapeau, suivre la lecture.
  const [markers, setMarkers] = useState(song.markers ?? [])
  const changeMarkers = (next: Marker[]) => {
    setMarkers(next)
    return updateSong(song, () => ({ markers: next }))
  }
  const [section, setSection] = useState(-1)
  const [placing, setPlacing] = useState<number>()
  const pdfControl = useRef<PdfControl>(null)
  const pdfTab = tab && fileKind(tab.name) === 'pdf' ? tab.name : undefined
  const videoLink: VideoLink = {
    markers,
    onMarkersChange: changeMarkers,
    controlRef: playerControl,
    onMarkerJump: (i) => pdfControl.current?.show(i),
    onSectionChange: (i, playing) => {
      setSection(i)
      if (playing && i >= 0) pdfControl.current?.show(i, true)
    },
    onPlaceMarker: pdfTab ? setPlacing : undefined,
    placedOn: pdfTab,
  }
  const pdfLink: PdfLink | undefined =
    pdfTab && hasVideo
      ? {
          file: pdfTab,
          markers,
          current: section,
          placing,
          onPlace: (i, point) => {
            setPlacing(undefined)
            changeMarkers(placeOnTab(markers, i, pdfTab, point)).catch(() => {})
          },
          onCancel: () => setPlacing(undefined),
          onMarkerClick: (i) => playerControl.current?.goToMarker(i),
        }
      : undefined

  const [stacked, setStacked] = useState(false)
  const layout: Layout = stacked ? 'stacked' : 'side'
  const [splits, setSplits] = useState(() => ({ side: storedSplit(song, 'side'), stacked: storedSplit(song, 'stacked') }))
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
    // Échap déjà traité par le lecteur vidéo (bulle, plein écran) ou bulle ouverte (elle se ferme seule) : pas de retour.
    const popoverOpen = () => {
      try {
        return !!document.querySelector(':popover-open')
      } catch {
        return false // sélecteur inconnu (jsdom)
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || popoverOpen()) return
      const fullscreen = document.fullscreenElement
      const target = event.target as HTMLElement
      const typing = target.matches?.('input:not([type=checkbox], [type=radio], [type=range]), textarea, select, [contenteditable]')
      if (event.key.toLowerCase() === 'e' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat && !typing) {
        event.preventDefault()
        const menu = document.getElementById(statusMenu)
        menu?.showPopover?.()
        menu?.querySelector<HTMLInputElement>('input:checked')?.focus()
        return
      }
      if (status === 'done' && event.key.toLowerCase() === 'j' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat && !typing) {
        event.preventDefault()
        togglePlayed(!playedToday)
        return
      }
      if (status === 'done' && playedToday && event.key.toLowerCase() === 'r' && !event.metaKey && !event.ctrlKey && !event.altKey && !event.repeat && !typing) {
        event.preventDefault()
        togglePlayed(true, !again)
        return
      }
      if ((event.metaKey && event.key === '[') || (event.key === 'Escape' && !fullscreen)) {
        event.preventDefault()
        onBack()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onBack, status, statusMenu, togglePlayed, playedToday, again])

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
  const saveSplit = (value: number) => updateSong(song, () => ({ split: { ...splits, [layout]: value } })).catch(() => {})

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

  function onPointerUp() {
    if (!dragging) return
    setDragging(false)
    saveSplit(split)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragging) return
    const r = panesRef.current!.getBoundingClientRect()
    setSplit(clampSplit(stacked ? ((event.clientY - r.top) / r.height) * 100 : ((event.clientX - r.left) / r.width) * 100))
  }

  const videoPane = video ? (
    <div className="pane video-pane">
      <VideoPane song={song} file={video} link={videoLink} />
    </div>
  ) : (
    song.youtubeUrl && (
      <div className="pane video-pane">
        <YouTubePane song={song} youtube={youtube} error={youtubeFailure} onError={setYoutubeFailure} link={videoLink} />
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
          {song.artist && <span className="secondary">
              <span className="visually-hidden"> · </span>
              {song.artist}
            </span>}
        </h1>
        <StatusMenu
          id={statusMenu}
          status={status}
          shortcut="E"
          className="song-status"
          onChoose={async (next) => {
            const previous = status
            setStatusState(next)
            try {
              await updateSong(song, () => ({ status: next, statusAt: Date.now() }))
              setAnnounce(`${song.name} : ${statusLabel(next)}.`)
            } catch (error) {
              setStatusState(previous)
              throw error
            }
          }}
        />
        {status === 'done' && (
          <label className="played-toggle" title="Joué aujourd’hui (J)">
            <input type="checkbox" className="visually-hidden" checked={playedToday} aria-label="Joué aujourd’hui" aria-keyshortcuts="J" onChange={(e) => togglePlayed(e.target.checked)} />
            <svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true">
              <circle cx="11" cy="11" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
              {playedToday && <path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            </svg>
            <span className="played-label">Joué</span>
          </label>
        )}
        {status === 'done' && playedToday && (
          <button className="played-toggle" aria-pressed={again} title="À revoir (R)" aria-keyshortcuts="R" onClick={() => togglePlayed(true, !again)}>
            <AgainIcon />
            <span className="played-label">À revoir</span>
          </button>
        )}
        <p className="visually-hidden" aria-live="polite">
          {announce}
        </p>
        {showYouTube && (
          <a
            className="icon-button"
            href={song.youtubeUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="Ouvrir dans YouTube"
            title="Ouvrir dans YouTube"
            onClick={(e) => {
              const control = playerControl.current
              e.currentTarget.href = linkAt(song.youtubeUrl!, control?.time() ?? 0)
              control?.pause()
            }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
            </svg>
          </a>
        )}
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
        <Metronome settings={metronome} onChange={setMetronome} />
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
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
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
              <TabPane song={song} file={tab} hasVideo={hasVideo} link={pdfLink} pdfControl={pdfControl} />
            </div>
          )}
        </main>
      )}
    </div>
  )
}
