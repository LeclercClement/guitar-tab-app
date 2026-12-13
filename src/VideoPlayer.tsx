// Lecteur vidéo de travail : barre de transport maison sous l'image (vitesse, boucle A-B, image par image, raccourcis).
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import processorUrl from '@soundtouchjs/audio-worklet/processor?url'
import {
  activate,
  activeOwner,
  addMarker,
  commonKey,
  type ActiveDetail,
  centsText,
  currentMarker,
  markerName,
  markerSection,
  nextMarker,
  nudgeMarker,
  previousMarker,
  type Marker,
  formatTime,
  frameTarget,
  pitchHelp,
  pitchText,
  placeLoopPoint,
  positionText,
  semitonesText,
  speeds,
  speedText,
  spokenPitch,
  spokenTime,
  stepCents,
  stepSemitones,
  stepSpeed,
  tip,
  type Loop,
  fitVideoSettings,
  nearestSpeed,
  type VideoSettings,
} from './player.ts'
import { buffering, ended, loadYouTubeApi, playing as ytPlaying, youtubeMedia, youtubeSpeeds, type YouTubePlayer } from './youtube.ts'
import { useCountsAsPractice } from './practice.ts'

// Safari 17+ : sans le type « playback », le mode silencieux de l'iPad coupe le son passé par Web Audio.
declare global {
  interface Navigator {
    audioSession?: { type: string }
  }
}

const pitchFailure = 'Changement de hauteur indisponible sur cet appareil.'

export function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

// Flèche circulaire avec « 5 » : vers la gauche pour reculer, retournée pour avancer.
const Jump5 = ({ forward }: { forward?: boolean }) => (
  <Icon>
    <g transform={forward ? 'matrix(-1 0 0 1 24 0)' : undefined}>
      <path d="M12 4a8 8 0 1 1-8 8" />
      <path d="m14.5 1.5-2.5 2.5 2.5 2.5" />
    </g>
    <text x="12" y="16" fontSize="9" fontWeight="600" textAnchor="middle" fill="currentColor" stroke="none">
      5
    </text>
  </Icon>
)

const saveFailure = 'Repères non enregistrés : ils seront perdus à la fermeture.'
const frameFailure = 'Image par image indisponible avec YouTube.'
const ytPitchFailure = 'Hauteur indisponible avec YouTube.'

// Ce que la barre utilise de la source : l'élément <video>, ou le lecteur YouTube adapté (youtubeMedia).
type Media = Pick<HTMLVideoElement, 'currentTime' | 'paused' | 'pause' | 'playbackRate'> & { play(): Promise<unknown> }

// Commandes données à l'écran du morceau (« Ouvrir dans YouTube »).
export interface PlayerControl {
  time(): number
  pause(): void
  goToMarker(i: number): void
}

interface Props {
  src?: string
  youtube?: { id: string; start: number }
  // Sans code : vidéo locale illisible. Avec YouTube : code d'erreur de l'API, ou -1 si le script ne se charge pas.
  onError: (code?: number) => void
  markers?: Marker[]
  onMarkersChange?: (markers: Marker[]) => Promise<unknown>
  controlRef?: { current: PlayerControl | null }
  settings?: Partial<VideoSettings>
  onSettingsChange?: (settings: VideoSettings) => void
  // Liaison avec la tablature PDF (fiche reperes-pdf) : saut à un repère, section en cours, placement.
  onMarkerJump?: (i: number) => void
  onSectionChange?: (i: number, playing: boolean) => void
  onPlaceMarker?: (i: number) => void
  placedOn?: string // nom du PDF affiché : épingle remplie si le repère y est placé
}

const noMarkers: Marker[] = []

export default function VideoPlayer({ src, youtube, onError, markers: initialMarkers = noMarkers, onMarkersChange, controlRef, settings, onSettingsChange, onMarkerJump, onSectionChange, onPlaceMarker, placedOn }: Props) {
  // Réglages retrouvés dès le premier affichage (valeurs initiales, pas un effet après coup).
  const [saved] = useState(() => fitVideoSettings(youtube ? { ...settings, semis: 0, cents: 0 } : settings))
  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const ytRef = useRef<{ player: YouTubePlayer; media: Media }>(null)
  const ytHostRef = useRef<HTMLDivElement>(null)
  const [speedList, setSpeedList] = useState(speeds)
  const popoverRef = useRef<HTMLDivElement>(null)
  const popoverId = useId()
  const pitchPopoverRef = useRef<HTMLDivElement>(null)
  const pitchPopoverId = useId()
  const [semis, setSemis] = useState(saved.semis)
  const [cents, setCents] = useState(saved.cents)
  const [pitchFailed, setPitchFailed] = useState(false)
  const markersPopoverRef = useRef<HTMLDivElement>(null)
  const markersPopoverId = useId()
  const [markers, setMarkers] = useState(initialMarkers)
  // Repères changés hors du lecteur (placés sur la tablature) : la nouvelle liste remplace la sienne.
  const [givenMarkers, setGivenMarkers] = useState(initialMarkers)
  if (givenMarkers !== initialMarkers) {
    setGivenMarkers(initialMarkers)
    setMarkers(initialMarkers)
  }
  const [editing, setEditing] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  // Son branché sur SoundTouch au premier changement de hauteur, une seule fois par élément vidéo.
  const audio = useRef<{ ctx: AudioContext; node: Promise<AudioParam> }>(null)
  const [duration, setDuration] = useState(NaN)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  useCountsAsPractice(playing)
  const [speed, setSpeed] = useState(saved.speed)
  const [loop, setLoop] = useState<Loop>(saved.loop)
  const [looping, setLooping] = useState(saved.looping)
  const [fullscreen, setFullscreen] = useState(false)
  const [message, setMessage] = useState('')
  const [ytReady, setYtReady] = useState(false)
  const [active, setActive] = useState(true)
  const [me] = useState(() => ({}))
  const frame = useRef(1 / 30) // durée d'une image, mesurée dès que possible
  const ready = Number.isFinite(duration)
  const canFullscreen = document.fullscreenEnabled
  const hasLoop = loop.a !== undefined
  const video = (): Media => ytRef.current?.media ?? videoRef.current!

  // Lus par la surveillance de B et par le clavier, sans réinstaller leurs écouteurs.
  const loopRef = useRef({ loop, looping })
  const keyRef = useRef(onKey)
  const endedRef = useRef(onEnded)
  useEffect(() => {
    loopRef.current = { loop, looping }
    keyRef.current = onKey
    endedRef.current = onEnded
    if (controlRef) {
      controlRef.current = {
        time: () => (ready ? video().currentTime : 0),
        pause: () => ready && video().pause(),
        goToMarker: (i) => ready && i < markers.length && goToMarker(i),
      }
    }
  })

  // Lecteur YouTube : créé à l'ouverture, suivi toutes les 100 ms (pas d'événement de temps à travers l'iframe).
  useEffect(() => {
    if (!youtube) return
    let player: YouTubePlayer | undefined
    let timer = 0
    let active = true
    let known = false // durée connue
    loadYouTubeApi().then(
      (YT) => {
        if (!active) return
        const host = document.createElement('div') // remplacé par l'iframe, hors de l'arbre React
        ytHostRef.current!.append(host)
        player = new YT.Player(host, {
          videoId: youtube.id,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { controls: 0, disablekb: 1, playsinline: 1, rel: 0, iv_load_policy: 3, fs: 0, start: Math.floor(saved.looping ? saved.loop.a! : youtube.start) },
          events: {
            onReady: ({ target }) => {
              target.getIframe().title = 'Vidéo YouTube'
              setYtReady(true)
              ytRef.current = { player: target, media: youtubeMedia(target) }
              const list = youtubeSpeeds(target.getAvailablePlaybackRates())
              setSpeedList(list)
              const rate = nearestSpeed(saved.speed, list)
              setSpeed(rate)
              target.setPlaybackRate(rate / 100)
              timer = window.setInterval(() => {
                const d = target.getDuration()
                if (d > 0 && !known) {
                  known = true
                  dropLoopBeyond(d)
                }
                if (d > 0) setDuration(d)
                const t = target.getCurrentTime()
                setTime(t)
                if (target.getPlayerState() === ytPlaying) checkLoop(t)
              }, 100)
            },
            onStateChange: ({ data }) => {
              setPlaying(data === ytPlaying || data === buffering)
              if (data === ytPlaying) activate(me, true)
              if (data === ended) endedRef.current()
            },
            onError: ({ data }) => onError(data),
          },
        })
        ytHostRef.current!.querySelector('iframe')?.setAttribute('title', 'Vidéo YouTube') // avant onReady, si déjà là
      },
      () => active && onError(-1),
    )
    return () => {
      active = false
      clearInterval(timer)
      ytRef.current = null
      player?.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un seul lecteur par vidéo
  }, [youtube?.id])

  const isYouTube = !!youtube
  // Un clic dans l'iframe lui donne le focus : on le rend au panneau pour garder les raccourcis.
  useEffect(() => {
    if (!isYouTube) return
    const onBlur = () =>
      setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement && rootRef.current?.contains(document.activeElement)) rootRef.current.focus()
      })
    window.addEventListener('blur', onBlur)
    return () => window.removeEventListener('blur', onBlur)
  }, [isYouTube])

  // Enregistrés à chaque changement (l'écran du morceau ignore une valeur identique) ; jamais à chaque image.
  // Valeurs d'ouverture ignorées : un morceau simplement ouvert ne compte pas comme modifié.
  const savedSettings = useRef(JSON.stringify({ speed, semis, cents, loop, looping }))
  useEffect(() => {
    const value = { speed, semis, cents, loop, looping }
    if (JSON.stringify(value) === savedSettings.current) return
    savedSettings.current = JSON.stringify(value)
    onSettingsChange?.(value)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speed, semis, cents, loop, looping])

  // Durée connue : une boucle retenue qui dépasse la vidéo (réexportée plus courte) est effacée.
  function dropLoopBeyond(d: number) {
    const { loop } = loopRef.current
    if (loop.a === undefined || fitVideoSettings({ loop }, speeds, d).loop.a !== undefined) return
    setLoop({})
    setLooping(false)
  }

  function checkLoop(t: number) {
    const { loop, looping } = loopRef.current
    if (looping && loop.b !== undefined && t >= loop.b) video().currentTime = loop.a!
  }

  // Surveillance de B à chaque image (timeupdate ne passe que 4 fois par seconde) et durée d'une image.
  useEffect(() => {
    const v = videoRef.current
    if (!v || !('requestVideoFrameCallback' in v)) return
    let last: VideoFrameCallbackMetadata | undefined
    let id = 0
    const onFrame: VideoFrameRequestCallback = (_, meta) => {
      if (last && meta.presentedFrames === last.presentedFrames + 1) {
        const d = meta.mediaTime - last.mediaTime
        if (d > 0 && d < 0.1) frame.current = d
      }
      last = meta
      checkLoop(meta.mediaTime)
      id = v.requestVideoFrameCallback(onFrame)
    }
    id = v.requestVideoFrameCallback(onFrame)
    return () => v.cancelVideoFrameCallback(id)
  }, [])

  useEffect(
    () => () => {
      void audio.current?.ctx.close().catch(() => {})
    },
    [],
  )
  useEffect(
    () => () => {
      if (controlRef) controlRef.current = null
    },
    [controlRef],
  )

  // Peut être appelé hors geste (onLoadedMetadata) : le contexte reste alors suspendu sur Safari,
  // il est relancé dans togglePlay et à chaque événement `play` de la vidéo.
  function connectAudio() {
    if (audio.current) {
      if (audio.current.ctx.state !== 'running') audio.current.ctx.resume().catch(() => {})
      return audio.current.node
    }
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    const ctx = new AudioContext()
    ctx.resume().catch(() => {})
    const node = (async () => {
      const { SoundTouchNode } = await import('@soundtouchjs/audio-worklet')
      await SoundTouchNode.register(ctx, processorUrl)
      const st = new SoundTouchNode({ context: ctx })
      ctx.createMediaElementSource(videoRef.current!).connect(st).connect(ctx.destination)
      return st.pitchSemitones // la vitesse reste sur la vidéo (preservesPitch) : playbackRate du nœud à 1
    })()
    audio.current = { ctx, node }
    return node
  }

  function changePitch(s: number, c: number) {
    setSemis(s)
    setCents(c)
    setMessage(s || c ? `Hauteur ${spokenPitch(s, c)}.` : "Hauteur d'origine.")
    applyPitch(s, c)
  }
  function applyPitch(s: number, c: number) {
    if (!audio.current && !s && !c) return
    let node
    try {
      node = connectAudio()
    } catch {
      node = Promise.reject() // pas de Web Audio
    }
    node.then(
      (param) => (param.value = s + c / 100),
      () => {
        audio.current?.ctx.close().catch(() => {})
        setSemis(0)
        setCents(0)
        setPitchFailed(true)
        setMessage(pitchFailure)
      },
    )
  }

  // Un autre lecteur touché ou lancé : celui-ci n'est plus actif, et se met en pause si l'autre joue.
  useEffect(() => {
    const onActive = ({ detail }: CustomEvent<ActiveDetail>) => {
      setActive(detail.owner === me)
      if (detail.owner !== me && detail.playing) (ytRef.current?.media ?? videoRef.current)?.pause()
    }
    window.addEventListener('player-active', onActive as EventListener)
    activate(me)
    return () => {
      window.removeEventListener('player-active', onActive as EventListener)
      if (activeOwner === me) activate(null)
    }
  }, [me])

  useEffect(() => {
    const onChange = () => setFullscreen(!!rootRef.current && document.fullscreenElement === rootRef.current)
    const onKeyDown = (event: KeyboardEvent) => keyRef.current(event)
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  // `final` faux pendant le glissement de la barre de position : YouTube ne recharge pas à chaque pas.
  function seek(t: number, final = true) {
    const clamped = Math.min(Math.max(t, 0), duration)
    if (ytRef.current) ytRef.current.player.seekTo(clamped, final)
    else video().currentTime = clamped
    setTime(clamped)
  }
  function onEnded() {
    if (!looping || !hasLoop) return
    // YouTube : play() à l'état « terminé » repartirait de 0, on relance donc directement depuis A.
    if (ytRef.current) {
      ytRef.current.player.seekTo(loop.a!, true)
      ytRef.current.player.playVideo()
      return
    }
    video().currentTime = loop.a!
    video().play().catch(() => {})
  }
  // Appelé dans un geste : Safari ne relance le contexte audio qu'à ce moment-là.
  function togglePlay() {
    if (audio.current && audio.current.ctx.state !== 'running') audio.current.ctx.resume().catch(() => {})
    if (video().paused) void video().play().catch(() => {})
    else video().pause()
  }
  const restart = () => seek(looping && hasLoop ? loop.a! : 0)
  function stepFrame(direction: number) {
    if (youtube) return setMessage(frameFailure)
    video().pause()
    seek(frameTarget(video().currentTime, frame.current, direction))
  }
  const step = (direction: number) => stepSpeed(speed, direction, speedList)
  function changeSpeed(percent: number, announce = false) {
    setSpeed(percent)
    video().playbackRate = percent / 100
    if (announce) setMessage(`Vitesse ${speedText(percent)}.`)
  }
  function place(which: 'a' | 'b') {
    const next = placeLoopPoint(loop, which, video().currentTime, duration)
    setLoop(next)
    if (which === 'b') setLooping(true)
    setMessage(
      which === 'a'
        ? `Début de boucle à ${spokenTime(next.a!)}.`
        : `Fin de boucle à ${spokenTime(next.b!)}. Boucle activée.`,
    )
  }
  function toggleLoop() {
    setLooping(!looping)
    setMessage(looping ? 'Boucle désactivée.' : 'Boucle activée.')
  }
  function clearLoop() {
    setLoop({})
    setLooping(false)
    setMessage('Boucle effacée.')
    popoverRef.current?.hidePopover?.()
  }

  // Enregistrés à chaque changement ; en cas d'échec ils restent utilisables pendant la séance.
  function changeMarkers(next: Marker[]) {
    setMarkers(next)
    onMarkersChange?.(next).then(
      () => setSaveFailed(false),
      () => {
        setSaveFailed(true)
        setMessage('Repères non enregistrés.')
      },
    )
  }
  const markerLabel = (i: number) => `Repère ${i + 1}, ${markers[i].name || spokenTime(markers[i].time)}`
  function addMarkerHere() {
    const { markers: next, index, added } = addMarker(markers, video().currentTime)
    if (!added) return setMessage(`Repère ${index + 1} déjà à cet endroit.`)
    changeMarkers(next)
    setMessage(`Repère ${index + 1} à ${spokenTime(next[index].time)}.`)
  }
  // Sauter hors de la boucle active la désactive : sinon « après B, retour à A » annulerait le saut.
  function goTo(t: number, text: string) {
    const leaves = looping && hasLoop && (t < loop.a! || t >= loop.b!)
    if (leaves) setLooping(false)
    seek(t)
    setMessage(leaves ? `${text} Boucle désactivée.` : text)
  }
  function goToMarker(i: number) {
    goTo(markers[i].time, `${markerLabel(i)}.`)
    onMarkerJump?.(i)
  }
  function loopSection(i: number) {
    onMarkerJump?.(i)
    const section = markerSection(markers, i, duration)
    setLoop(section)
    setLooping(true)
    seek(section.a!)
    setMessage(`Section ${i + 1} en boucle, de ${spokenTime(section.a!)} à ${spokenTime(section.b!)}.`)
  }
  function removeMarker(i: number) {
    if (markers.length === 1) setEditing(false)
    changeMarkers(markers.filter((_, j) => j !== i))
    setMessage(`Repère ${i + 1} supprimé.`)
  }

  const toggleFullscreen = () =>
    (document.fullscreenElement ? document.exitFullscreen() : rootRef.current!.requestFullscreen()).catch(() => {})

  function onKey(event: KeyboardEvent) {
    const t = event.target
    if (event.metaKey || event.ctrlKey || event.defaultPrevented || !ready) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    // Échap passe même depuis un champ (« Nom du repère ») : il ferme la bulle au lieu de revenir à la liste.
    if (
      key !== 'Escape' &&
      (t instanceof HTMLSelectElement ||
      t instanceof HTMLTextAreaElement ||
      (t instanceof HTMLInputElement && t.type !== 'range') ||
      (t instanceof HTMLElement && t.isContentEditable))
    ) {
      return
    }
    if (!active && commonKey(key, event)) return
    const now = video().currentTime
    if (event.repeat && [' ', 'l', 'f', 'm', 'Backspace'].includes(key)) return
    if (t instanceof HTMLInputElement && (key === 'ArrowUp' || key === 'ArrowDown')) return
    // Chiffres par position (event.code) : identiques en AZERTY et QWERTY, et ⌥ ne change pas le code sur Mac.
    const digit = /^(Digit|Numpad)([1-9])$/.exec(event.code)?.[2]
    if (digit) {
      const i = Number(digit) - 1
      if (i >= markers.length) return
      if (event.altKey) loopSection(i)
      else goToMarker(i)
      event.preventDefault()
      return
    }
    switch (key) {
      case 'Escape': {
        const open = [popoverRef, pitchPopoverRef, markersPopoverRef].find((r) => r.current?.matches(':popover-open'))
        if (open) open.current!.hidePopover()
        else if (fullscreen) document.exitFullscreen().catch(() => {})
        else return // retour à la liste (SongView)
        break
      }
      case 'm':
        addMarkerHere()
        break
      case 'p': {
        const i = previousMarker(markers, now)
        if (i < 0) goTo(0, 'Début.')
        else goToMarker(i)
        break
      }
      case 's': {
        const i = nextMarker(markers, now)
        if (i < 0) setMessage('Aucun repère après.')
        else goToMarker(i)
        break
      }
      case ' ': // même si un bouton de la barre a le focus : il s'active avec Entrée
        togglePlay()
        break
      case '0':
      case 'à':
      case 'Home':
        restart()
        break
      case 'ArrowLeft':
      case 'ArrowRight': {
        const direction = key === 'ArrowLeft' ? -1 : 1
        if (event.altKey) stepFrame(direction)
        else seek(now + direction * (event.shiftKey ? 1 : 5))
        break
      }
      case ',':
        stepFrame(-1)
        break
      case '.':
        stepFrame(1)
        break
      case 'ArrowDown':
      case 'ArrowUp': {
        const direction = key === 'ArrowUp' ? 1 : -1
        if (!event.shiftKey) changeSpeed(step(direction), true)
        else if (youtube) setMessage(ytPitchFailure)
        else if (pitchFailed) return
        else if (event.altKey) changePitch(semis, stepCents(cents, direction))
        else changePitch(stepSemitones(semis, direction), cents)
        break
      }
      case '-':
        changeSpeed(step(-1), true)
        break
      case '+':
      case '=':
        changeSpeed(step(1), true)
        break
      case 'h':
        if (youtube) setMessage(ytPitchFailure)
        else if (pitchFailed) return
        else changePitch(0, 0)
        break
      case 'a':
      case 'b':
        place(key)
        break
      case 'l':
        if (hasLoop) toggleLoop()
        break
      case 'Backspace':
        if (hasLoop) clearLoop()
        break
      case 'f':
        if (canFullscreen) toggleFullscreen()
        break
      default:
        return
    }
    event.preventDefault()
  }

  const at = (t: number | undefined) => (t === undefined || !ready ? 0 : t / duration)
  const fixedSpeed = speedList.length < 2
  const speedTitle = fixedSpeed ? 'Vitesse fixée par YouTube pour cette vidéo' : undefined
  const restartLabel = looping && hasLoop ? 'Revenir au début de la boucle' : 'Revenir au début'
  const playLabel = playing ? 'Pause' : 'Lecture'
  const current = currentMarker(markers, time)
  // Section atteinte (lecture, saut, recherche) : la tablature la met en avant, et la suit pendant la lecture.
  useEffect(() => {
    onSectionChange?.(current, playing)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current])

  return (
    <div className={`player${active ? ' active' : ''}`} ref={rootRef} tabIndex={-1} onPointerDown={() => activate(me)}>
      <div className="player-video">
        {youtube ? (
          <div className="youtube" ref={ytHostRef} />
        ) : (
          <video
            ref={videoRef}
            src={src}
            playsInline
            preload="metadata"
            onClick={ready ? togglePlay : undefined}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget
              v.preservesPitch = true
              // Réglages retrouvés : vitesse, hauteur (le son passe par SoundTouch, relancé au premier Lecture),
              // et départ à A si la boucle était active (vérifiée ici, la durée étant connue).
              v.playbackRate = speed / 100
              applyPitch(semis, cents)
              const fit = fitVideoSettings({ loop, looping }, speeds, v.duration)
              if (fit.looping) v.currentTime = fit.loop.a!
              dropLoopBeyond(v.duration)
              setDuration(v.duration)
            }}
            onDurationChange={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => {
              setTime(e.currentTarget.currentTime)
              checkLoop(e.currentTarget.currentTime)
            }}
            onPlay={() => {
              setPlaying(true)
              activate(me, true)
              if (audio.current && audio.current.ctx.state !== 'running') audio.current.ctx.resume().catch(() => {})
            }}
            onPause={() => setPlaying(false)}
            onEnded={onEnded}
            onError={() => onError()}
          />
        )}
        {(youtube ? !ytReady : !ready) && <p className="pane-message loading">Chargement…</p>}
      </div>

      <div className="transport">
        <div className="position">
          <span className="time">{ready ? formatTime(time) : formatTime(NaN)}</span>
          <div
            className={`track${hasLoop ? ' has-loop' : ''}${looping ? ' looping' : ''}`}
            style={{ '--p': at(time), '--a': at(loop.a), '--b': at(loop.b ?? duration) } as CSSProperties}
          >
            <input
              type="range"
              aria-label="Position"
              aria-valuetext={ready ? positionText(time, duration) : undefined}
              min={0}
              max={ready ? duration : 0}
              step="any"
              value={ready ? time : 0}
              disabled={!ready}
              onChange={(e) => seek(Number(e.target.value), !youtube)}
              onPointerUp={(e) => youtube && seek(Number(e.currentTarget.value))}
              onKeyUp={(e) => youtube && seek(Number(e.currentTarget.value))}
            />
            {loop.a !== undefined && (
              <span className="marker" style={{ '--at': at(loop.a) } as CSSProperties} aria-hidden="true">
                A
              </span>
            )}
            {loop.b !== undefined && (
              <span className="marker" style={{ '--at': at(loop.b) } as CSSProperties} aria-hidden="true">
                B
              </span>
            )}
            {ready &&
              markers.map((m, i) => (
                <span key={i} className="tick" style={{ '--at': at(m.time) } as CSSProperties} aria-hidden="true">
                  {i + 1}
                </span>
              ))}
          </div>
          <span className="time duration">{formatTime(duration)}</span>
          <button {...tip('Poser un repère', 'M')} disabled={!ready} onClick={addMarkerHere}>
            <Icon>
              <path d="M5 21V4h9l-1 3h6v8h-7l1-3H5M18 17v6M15 20h6" />
            </Icon>
          </button>
          <button aria-label="Repères" title="Repères (1…9, ⌥1…⌥9, P, S)" popoverTarget={markersPopoverId} disabled={!ready}>
            <Icon>
              <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />
            </Icon>
          </button>
        </div>

        <div className="controls">
          <div className="group speed-group">
            <button className="speed-step" aria-label="Ralentir" title={speedTitle ?? 'Ralentir (−)'} disabled={!ready || fixedSpeed || speed <= speedList[0]} onClick={() => changeSpeed(step(-1))}>
              <Icon>
                <path d="M5 12h14" />
              </Icon>
            </button>
            <select aria-label="Vitesse" title={speedTitle} value={speed} disabled={!ready || fixedSpeed} onChange={(e) => changeSpeed(Number(e.target.value))}>
              {speedList.map((s) => (
                <option key={s} value={s}>
                  {speedText(s)}
                </option>
              ))}
            </select>
            <button className="speed-step" aria-label="Accélérer" title={speedTitle ?? 'Accélérer (+)'} disabled={!ready || fixedSpeed || speed >= 100} onClick={() => changeSpeed(step(1))}>
              <Icon>
                <path d="M5 12h14M12 5v14" />
              </Icon>
            </button>
            {!youtube && (
              <button
                className={`pitch-button${semis || cents ? ' changed' : ''}`}
                aria-label={`Hauteur, ${spokenPitch(semis, cents)}`}
                title={pitchFailed ? pitchFailure : 'Hauteur (⇧↑ ⇧↓, H : hauteur d’origine)'}
                popoverTarget={pitchPopoverId}
                disabled={!ready || pitchFailed}
              >
                {semis || cents ? (
                  pitchText(semis, cents)
                ) : (
                  <Icon>
                    <path d="M9 3v8a3 3 0 0 0 6 0V3M12 14v7" />
                  </Icon>
                )}
              </button>
            )}
          </div>

          <div className="group transport-group">
            <button {...tip(restartLabel, '0')} disabled={!ready} onClick={restart}>
              <Icon>
                <path d="M5 5v14M19 12H9m4-5-5 5 5 5" />
              </Icon>
            </button>
            <button {...tip('Reculer de 5 secondes', '←')} disabled={!ready} onClick={() => seek(video().currentTime - 5)}>
              <Jump5 />
            </button>
            <button className="play-button" {...tip(playLabel, 'Espace')} disabled={!ready} onClick={togglePlay}>
              <Icon>
                {playing ? (
                  <path d="M8 5v14M16 5v14" strokeWidth="3.5" />
                ) : (
                  <path d="M8 4.5v15l12-7.5z" fill="currentColor" />
                )}
              </Icon>
            </button>
            <button {...tip('Avancer de 5 secondes', '→')} disabled={!ready} onClick={() => seek(video().currentTime + 5)}>
              <Jump5 forward />
            </button>
            {!youtube && (
              <>
                <button className="frame-button" {...tip('Image précédente', ',')} disabled={!ready} onClick={() => stepFrame(-1)}>
                  <Icon>
                    <path d="M18 6v12l-9-6zM6 6v12" />
                  </Icon>
                </button>
                <button className="frame-button" {...tip('Image suivante', '.')} disabled={!ready} onClick={() => stepFrame(1)}>
                  <Icon>
                    <path d="M6 6v12l9-6zM18 6v12" />
                  </Icon>
                </button>
              </>
            )}
          </div>

          <div className="group loop-group">
            <button
              className={`loop-point${loop.a !== undefined ? ' set' : ''}`}
              aria-label="Poser le début de boucle (A)"
              title="Poser le début de boucle (A)"
              disabled={!ready}
              onClick={() => place('a')}
            >
              A
            </button>
            <button
              className={`loop-point${loop.b !== undefined ? ' set' : ''}`}
              aria-label="Poser la fin de boucle (B)"
              title="Poser la fin de boucle (B)"
              disabled={!ready}
              onClick={() => place('b')}
            >
              B
            </button>
            <button className="loop-toggle" {...tip('Boucle', 'L')} aria-pressed={looping} disabled={!ready || !hasLoop} onClick={toggleLoop}>
              <Icon>
                <path d="m17 2 3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
              </Icon>
            </button>
            <button className="adjust-button" aria-label="Ajuster la boucle" title="Ajuster la boucle" popoverTarget={popoverId} disabled={!ready || !hasLoop}>
              <Icon>
                <path d="M12 4v8M8 8h8M8 18h8" />
              </Icon>
            </button>
            {canFullscreen && (
              <button
                className="fullscreen-button"
                {...tip(fullscreen ? 'Quitter le plein écran' : 'Plein écran', 'F')}
                disabled={!ready}
                onClick={toggleFullscreen}
              >
                <Icon>
                  <path d={fullscreen ? 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5' : 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'} />
                </Icon>
              </button>
            )}
          </div>
        </div>
      </div>

      <div id={popoverId} popover="auto" ref={popoverRef} className="loop-popover">
        {(['a', 'b'] as const).map((which) => (
          <div key={which} className="adjust-row" role="group" aria-label={which === 'a' ? 'Début de boucle' : 'Fin de boucle'}>
            <span className="adjust-letter" aria-hidden="true">
              {which.toUpperCase()}
            </span>
            <span className="time">{formatTime(loop[which] ?? NaN, true)}</span>
            {([-0.1, 0.1] as const).map((delta) => (
              <button
                key={delta}
                aria-label={delta < 0 ? 'Reculer de 0,1 seconde' : 'Avancer de 0,1 seconde'}
                disabled={loop[which] === undefined}
                onClick={() => {
                  const next = placeLoopPoint(loop, which, loop[which]! + delta, duration)
                  setLoop(next)
                  setMessage(`${which === 'a' ? 'Début' : 'Fin'} de boucle à ${formatTime(next[which]!, true)}.`)
                }}
              >
                <Icon>
                  <path d={delta < 0 ? 'M5 12h14' : 'M5 12h14M12 5v14'} />
                </Icon>
              </button>
            ))}
          </div>
        ))}
        <button className="clear-loop" title="Effacer la boucle (⌫)" onClick={clearLoop}>
          Effacer la boucle
        </button>
      </div>

      <div id={pitchPopoverId} popover="auto" ref={pitchPopoverRef} className="loop-popover pitch-popover">
        <div className="pitch-head">
          <strong>Hauteur</strong>
          <button title="Hauteur d'origine (H)" disabled={!semis && !cents} onClick={() => changePitch(0, 0)}>
            Hauteur d'origine
          </button>
        </div>
        {pitchFailed && <p>{pitchFailure}</p>}
        <div className="adjust-row">
          <button aria-label="Baisser d'un demi-ton" title="Baisser d'un demi-ton (⇧↓)" disabled={pitchFailed || semis <= -12} onClick={() => changePitch(stepSemitones(semis, -1), cents)}>
            <Icon>
              <path d="M5 12h14" />
            </Icon>
          </button>
          <span className="pitch-value">{semitonesText(semis)}</span>
          <button aria-label="Monter d'un demi-ton" title="Monter d'un demi-ton (⇧↑)" disabled={pitchFailed || semis >= 12} onClick={() => changePitch(stepSemitones(semis, 1), cents)}>
            <Icon>
              <path d="M5 12h14M12 5v14" />
            </Icon>
          </button>
        </div>
        <p className="pitch-help">{pitchHelp(semis)}</p>
        <div className="adjust-row">
          <span className="pitch-fine">Réglage fin</span>
          <button aria-label="Baisser de 5 cents" title="Baisser de 5 cents (⌥⇧↓)" disabled={pitchFailed || cents <= -50} onClick={() => changePitch(semis, stepCents(cents, -1))}>
            <Icon>
              <path d="M5 12h14" />
            </Icon>
          </button>
          <span className="pitch-value">{centsText(cents)}</span>
          <button aria-label="Monter de 5 cents" title="Monter de 5 cents (⌥⇧↑)" disabled={pitchFailed || cents >= 50} onClick={() => changePitch(semis, stepCents(cents, 1))}>
            <Icon>
              <path d="M5 12h14M12 5v14" />
            </Icon>
          </button>
        </div>
      </div>

      <div
        id={markersPopoverId}
        popover="auto"
        ref={markersPopoverRef}
        className="loop-popover markers-popover"
        onToggle={(e) => (e.nativeEvent as ToggleEvent).newState === 'closed' && setEditing(false)}
      >
        <div className="pitch-head">
          <strong>Repères</strong>
          <button disabled={!markers.length} onClick={() => setEditing(!editing)}>
            {editing ? 'OK' : 'Modifier'}
          </button>
        </div>
        {saveFailed && <p className="markers-error">{saveFailure}</p>}
        {!markers.length && <p className="pitch-help">Aucun repère. Touchez ⚑ pendant la lecture pour marquer un passage (touche M).</p>}
        <ol className="markers-list">
          {markers.map((m, i) => (
            <li key={i} className="adjust-row">
              {editing ? (
                <>
                  <input
                    type="text"
                    aria-label={`Nom du repère ${i + 1}`}
                    placeholder={formatTime(m.time)}
                    maxLength={30}
                    enterKeyHint="done"
                    value={m.name ?? ''}
                    onChange={(e) => changeMarkers(markers.map((x, j) => (j === i ? { ...x, name: e.target.value.trim() ? e.target.value : undefined } : x)))}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  />
                  <button aria-label="Reculer le repère de 0,1 seconde" onClick={() => changeMarkers(nudgeMarker(markers, i, -0.1, duration))}>
                    <Icon>
                      <path d="M5 12h14" />
                    </Icon>
                  </button>
                  <span className="time">{formatTime(m.time, true)}</span>
                  <button aria-label="Avancer le repère de 0,1 seconde" onClick={() => changeMarkers(nudgeMarker(markers, i, 0.1, duration))}>
                    <Icon>
                      <path d="M5 12h14M12 5v14" />
                    </Icon>
                  </button>
                  {onPlaceMarker && (
                    <button
                      className="place-marker"
                      aria-label={`Placer le repère ${i + 1} sur la tablature`}
                      title="Placer sur la tablature"
                      aria-pressed={!!(placedOn && m.tabs?.[placedOn])}
                      onClick={() => {
                        markersPopoverRef.current?.hidePopover?.()
                        onPlaceMarker(i)
                      }}
                    >
                      <Icon>
                        <path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" fill={placedOn && m.tabs?.[placedOn] ? 'currentColor' : 'none'} />
                        <circle cx="12" cy="10" r="2" />
                      </Icon>
                    </button>
                  )}
                  <button className="delete-marker" aria-label={`Supprimer le repère ${i + 1}`} onClick={() => removeMarker(i)}>
                    Supprimer
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="marker-go"
                    aria-label={m.name ? `${markerLabel(i)}, ${spokenTime(m.time)}` : markerLabel(i)}
                    aria-current={i === current || undefined}
                    onClick={() => goToMarker(i)}
                  >
                    <span className="marker-number">{i + 1}</span>
                    <span className="marker-name">{markerName(m)}</span>
                    {m.name && <span className="time">{formatTime(m.time)}</span>}
                  </button>
                  <button aria-label={`Boucler la section ${i + 1}`} title={`Boucler la section ${i + 1}${i < 9 ? ` (⌥${i + 1})` : ''}`} onClick={() => loopSection(i)}>
                    <Icon>
                      <path d="m17 2 3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
                    </Icon>
                  </button>
                </>
              )}
            </li>
          ))}
        </ol>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {message}
      </p>
    </div>
  )
}
