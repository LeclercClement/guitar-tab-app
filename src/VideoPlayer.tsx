// Lecteur vidéo de travail : barre de transport maison sous l'image (vitesse, boucle A-B, image par image, raccourcis).
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import processorUrl from '@soundtouchjs/audio-worklet/processor?url'
import {
  addMarker,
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
  type Loop,
} from './player.ts'

// Safari 17+ : sans le type « playback », le mode silencieux de l'iPad coupe le son passé par Web Audio.
declare global {
  interface Navigator {
    audioSession?: { type: string }
  }
}

const pitchFailure = 'Changement de hauteur indisponible sur cet appareil.'

function Icon({ children }: { children: ReactNode }) {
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

const tip = (label: string, key: string) => ({ 'aria-label': label, title: `${label} (${key})` })

const saveFailure = 'Repères non enregistrés : ils seront perdus à la fermeture.'

interface Props {
  src?: string
  onError: () => void
  markers?: Marker[]
  onMarkersChange?: (markers: Marker[]) => Promise<unknown>
}

export default function VideoPlayer({ src, onError, markers: initialMarkers = [], onMarkersChange }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const popoverId = useId()
  const pitchPopoverRef = useRef<HTMLDivElement>(null)
  const pitchPopoverId = useId()
  const [semis, setSemis] = useState(0)
  const [cents, setCents] = useState(0)
  const [pitchFailed, setPitchFailed] = useState(false)
  const markersPopoverRef = useRef<HTMLDivElement>(null)
  const markersPopoverId = useId()
  const [markers, setMarkers] = useState(initialMarkers)
  const [editing, setEditing] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  // Son branché sur SoundTouch au premier changement de hauteur, une seule fois par élément vidéo.
  const audio = useRef<{ ctx: AudioContext; node: Promise<AudioParam> }>(null)
  const [duration, setDuration] = useState(NaN)
  const [time, setTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(100)
  const [loop, setLoop] = useState<Loop>({})
  const [looping, setLooping] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [message, setMessage] = useState('')
  const frame = useRef(1 / 30) // durée d'une image, mesurée dès que possible
  const ready = Number.isFinite(duration)
  const canFullscreen = document.fullscreenEnabled
  const hasLoop = loop.a !== undefined
  const video = () => videoRef.current!

  // Lus par la surveillance de B et par le clavier, sans réinstaller leurs écouteurs.
  const loopRef = useRef({ loop, looping })
  const keyRef = useRef(onKey)
  useEffect(() => {
    loopRef.current = { loop, looping }
    keyRef.current = onKey
  })

  function checkLoop(t: number) {
    const { loop, looping } = loopRef.current
    if (looping && loop.b !== undefined && t >= loop.b) video().currentTime = loop.a!
  }

  // Surveillance de B à chaque image (timeupdate ne passe que 4 fois par seconde) et durée d'une image.
  useEffect(() => {
    const v = videoRef.current!
    if (!('requestVideoFrameCallback' in v)) return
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

  // Appelé dans le geste de l'utilisateur : le contexte audio est créé et relancé avant tout `await`.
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
      ctx.createMediaElementSource(video()).connect(st).connect(ctx.destination)
      return st.pitchSemitones // la vitesse reste sur la vidéo (preservesPitch) : playbackRate du nœud à 1
    })()
    audio.current = { ctx, node }
    return node
  }

  function changePitch(s: number, c: number) {
    setSemis(s)
    setCents(c)
    setMessage(s || c ? `Hauteur ${spokenPitch(s, c)}.` : "Hauteur d'origine.")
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

  function seek(t: number) {
    const clamped = Math.min(Math.max(t, 0), duration)
    video().currentTime = clamped
    setTime(clamped)
  }
  // Appelé dans un geste : Safari ne relance le contexte audio qu'à ce moment-là.
  function togglePlay() {
    if (audio.current && audio.current.ctx.state !== 'running') audio.current.ctx.resume().catch(() => {})
    if (video().paused) video().play().catch(() => {})
    else video().pause()
  }
  const restart = () => seek(looping && hasLoop ? loop.a! : 0)
  function stepFrame(direction: number) {
    video().pause()
    seek(frameTarget(video().currentTime, frame.current, direction))
  }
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
  const goToMarker = (i: number) => goTo(markers[i].time, `${markerLabel(i)}.`)
  function loopSection(i: number) {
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
        const step = key === 'ArrowUp' ? 1 : -1
        if (!event.shiftKey) changeSpeed(stepSpeed(speed, step), true)
        else if (pitchFailed) return
        else if (event.altKey) changePitch(semis, stepCents(cents, step))
        else changePitch(stepSemitones(semis, step), cents)
        break
      }
      case '-':
        changeSpeed(stepSpeed(speed, -1), true)
        break
      case '+':
      case '=':
        changeSpeed(stepSpeed(speed, 1), true)
        break
      case 'h':
        if (pitchFailed) return
        changePitch(0, 0)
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
  const restartLabel = looping && hasLoop ? 'Revenir au début de la boucle' : 'Revenir au début'
  const playLabel = playing ? 'Pause' : 'Lecture'
  const current = currentMarker(markers, time)

  return (
    <div className="player" ref={rootRef}>
      <div className="player-video">
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="metadata"
          onClick={ready ? togglePlay : undefined}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget
            v.preservesPitch = true
            setDuration(v.duration)
          }}
          onDurationChange={(e) => setDuration(e.currentTarget.duration)}
          onTimeUpdate={(e) => {
            setTime(e.currentTarget.currentTime)
            checkLoop(e.currentTarget.currentTime)
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            if (!looping || !hasLoop) return
            video().currentTime = loop.a!
            video().play().catch(() => {})
          }}
          onError={onError}
        />
        {!ready && <p className="pane-message loading">Chargement…</p>}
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
              onChange={(e) => seek(Number(e.target.value))}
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
            <button className="speed-step" {...tip('Ralentir', '−')} disabled={!ready || speed <= speeds[0]} onClick={() => changeSpeed(stepSpeed(speed, -1))}>
              <Icon>
                <path d="M5 12h14" />
              </Icon>
            </button>
            <select aria-label="Vitesse" value={speed} disabled={!ready} onChange={(e) => changeSpeed(Number(e.target.value))}>
              {speeds.map((s) => (
                <option key={s} value={s}>
                  {speedText(s)}
                </option>
              ))}
            </select>
            <button className="speed-step" {...tip('Accélérer', '+')} disabled={!ready || speed >= 100} onClick={() => changeSpeed(stepSpeed(speed, 1))}>
              <Icon>
                <path d="M5 12h14M12 5v14" />
              </Icon>
            </button>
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
