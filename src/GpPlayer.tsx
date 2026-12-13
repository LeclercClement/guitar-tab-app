// Tablature Guitar Pro (alphaTab) : partition en défilement vertical, barre de lecture sombre comme la vidéo
// (fiche étape 7). Chargé à la demande depuis SongView.
import { useEffect, useId, useRef, useState } from 'react'
import { AlphaTabApi, LayoutMode, PlayerMode, ScrollMode, StaveProfile, synth, type model } from '@coderline/alphatab'
import { bpm, defaultTrack, fitGpSettings, leavesLoop, placeBar, stepScale, type BarLoop, type GpSettings } from './gp.ts'
import { activate, activeOwner, commonKey, speeds, speedText, stepSpeed, tip, type ActiveDetail } from './player.ts'
import { Icon } from './VideoPlayer.tsx'
import { useCountsAsPractice } from './practice.ts'

const base = import.meta.env.BASE_URL
const soundFailure = 'Lecture audio indisponible sur cet appareil.'
const trackName = (t: model.Track) => t.name.trim() || `Piste ${t.index + 1}`

interface Props {
  url: string
  onError: (kind: 'unreadable' | 'empty') => void
  settings?: Partial<GpSettings>
  onSettingsChange?: (settings: GpSettings) => void
}

export default function GpPlayer({ url, onError, settings, onSettingsChange }: Props) {
  // Vitesse et taille retrouvées dès le premier affichage ; piste, muet / solo et boucle à la lecture de la partition.
  const [initial] = useState(() => fitGpSettings(settings, 0, 0, 0))
  const startAtA = useRef(false) // boucle retrouvée active : curseur posé sur A au premier dessin
  const scrollRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const apiRef = useRef<AlphaTabApi>(null)
  const popoverId = useId()
  const [me] = useState(() => ({}))
  const [active, setActive] = useState(() => activeOwner === null)
  const [score, setScore] = useState<model.Score>()
  const tracks = score?.tracks ?? []
  const [shown, setShown] = useState(0)
  const [mute, setMute] = useState<boolean[]>([])
  const [solo, setSolo] = useState<boolean[]>([])
  const [sound, setSound] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [playing, setPlaying] = useState(false)
  useCountsAsPractice(playing)
  const [bar, setBar] = useState(0)
  const [speed, setSpeed] = useState(initial.speed)
  const [scale, setScale] = useState(initial.scale)
  const [loop, setLoop] = useState<BarLoop>({})
  const [looping, setLooping] = useState(false)
  const [rendered, setRendered] = useState(0) // la surbrillance de la boucle attend le dessin de la partition
  const [message, setMessage] = useState('')
  const ready = tracks.length > 0
  const hasLoop = loop.b !== undefined
  const api = () => apiRef.current!
  const barCount = ready ? score!.masterBars.length : 0
  const tempo = ready ? bpm(score!.tempo, speed) : 0

  const loopRef = useRef(loop)
  const keyRef = useRef(onKey)
  const seekRef = useRef(seekBar)
  useEffect(() => {
    loopRef.current = loop
    keyRef.current = onKey
    seekRef.current = seekBar
  })

  // Ticks MIDI d'une mesure (première fois qu'elle est jouée, si reprises).
  function barTicks(i: number) {
    const lookup = api().tickCache!.getMasterBar(score!.masterBars[i])
    return { startTick: lookup.start, endTick: lookup.end }
  }

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const at = new AlphaTabApi(hostRef.current!, {
      core: { fontDirectory: `${base}alphatab/font/` },
      display: { layoutMode: LayoutMode.Page, staveProfile: StaveProfile.Tab, scale: initial.scale / 100 },
      player: {
        playerMode: PlayerMode.EnabledSynthesizer,
        soundFont: `${base}alphatab/soundfont/sonivox.sf3`,
        scrollElement: scrollRef.current!,
        scrollMode: ScrollMode.Continuous,
        scrollSpeed: reduced ? 0 : 300,
        resetPlaybackRangeOnClick: false,
      },
    })
    apiRef.current = at
    let loading = false // load() lit la partition d'un coup : une erreur pendant ce temps vient d'elle
    at.scoreLoaded.on((s) => {
      if (!s.tracks.length) return onError('empty')
      const fit = fitGpSettings(settings, s.tracks.length, s.masterBars.length, defaultTrack(s.tracks))
      setScore(s)
      setShown(fit.track)
      setRendered(0) // la boucle attend le dessin de la nouvelle piste
      setMute(fit.mute)
      setSolo(fit.solo)
      setLoop(fit.loop)
      setLooping(fit.looping)
      startAtA.current = fit.looping
      at.playbackSpeed = fit.speed / 100
      s.tracks.forEach((t, i) => {
        if (fit.mute[i]) at.changeTrackMute([t], true)
        if (fit.solo[i]) at.changeTrackSolo([t], true)
      })
      at.renderTracks([s.tracks[fit.track]])
    })
    at.error.on(() => (loading ? onError('unreadable') : setSound('failed')))
    at.playerReady.on(() => setSound((s) => (s === 'failed' ? s : 'ready')))
    at.playerStateChanged.on(({ state }) => {
      const on = state === synth.PlayerState.Playing
      setPlaying(on)
      if (on) activate(me, true)
    })
    // postRenderFinished : boundsLookup est prêt, la surbrillance de la boucle peut être posée.
    at.postRenderFinished.on(() => {
      setRendered((n) => {
        if (!n) scrollRef.current!.scrollTop = 0 // titre et accordage visibles au premier dessin
        return n + 1
      })
    })
    at.playedBeatChanged.on((beat) => setBar(beat.voice.bar.index))
    at.beatMouseDown.on((beat) => {
      const i = beat.voice.bar.index
      if (leavesLoop(loopRef.current, apiRef.current!.isLooping, i)) seekRef.current(i)
      else setBar(i)
    })
    // Glisser à la souris (sélection d'alphaTab) : A et B arrondis aux mesures, boucle activée.
    at.playbackRangeHighlightChanged.on(({ startBeat, endBeat }) => {
      if (!startBeat || !endBeat) return
      const a = startBeat.voice.bar.index
      const b = endBeat.voice.bar.index
      const l = loopRef.current
      if (l.a === Math.min(a, b) && l.b === Math.max(a, b)) return
      setLoop(placeBar({ a }, 'b', b))
      setLooping(true)
      setMessage(`Boucle mesures ${Math.min(a, b) + 1} à ${Math.max(a, b) + 1}. Boucle activée.`)
    })
    let active = true
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((data) => {
        if (!active) return
        loading = true
        try {
          at.load(data)
        } catch {
          onError('unreadable')
        }
        loading = false
      }, () => active && onError('unreadable'))
    return () => {
      active = false
      apiRef.current = null
      at.destroy()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un lecteur par fichier
  }, [url])

  // Boucle : zone surlignée et plage jouée en boucle, à chaque changement.
  useEffect(() => {
    const at = apiRef.current
    if (!at?.tickCache || !rendered) return
    if (!hasLoop) {
      at.clearPlaybackRangeHighlight()
      at.playbackRange = null
      at.isLooping = false
      return
    }
    const bars = at.tracks[0].staves[0].bars
    // shortcut: une boucle d'une mesure d'un seul temps n'est pas surlignée (alphaTab ne surligne pas un
    // début et une fin sur le même temps), elle est quand même jouée en boucle.
    at.highlightPlaybackRange(bars[loop.a!].voices[0].beats[0], bars[loop.b!].voices[0].beats.at(-1)!)
    at.playbackRange = looping ? { startTick: barTicks(loop.a!).startTick, endTick: barTicks(loop.b!).endTick } : null
    at.isLooping = looping
    if (startAtA.current && sound !== 'loading') {
      startAtA.current = false
      at.tickPosition = barTicks(loop.a!).startTick
      setBar(loop.a!)
      at.scrollToCursor()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loop, looping, rendered, sound])

  // Enregistrés à chaque changement, une fois la partition lue (l'écran du morceau ignore une valeur identique).
  // La première valeur une fois prête (celle de l'ouverture) n'est pas enregistrée : ouvrir n'est pas modifier.
  const savedSettings = useRef<string>(undefined)
  useEffect(() => {
    if (!ready) return
    const value = { speed, scale, track: shown, mute, solo, loop, looping }
    const json = JSON.stringify(value)
    if (savedSettings.current !== undefined && json !== savedSettings.current) onSettingsChange?.(value)
    savedSettings.current = json
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, speed, scale, shown, mute, solo, loop, looping])

  useEffect(() => {
    const onActive = ({ detail }: CustomEvent<ActiveDetail>) => {
      setActive(detail.owner === me || detail.owner === null)
      if (detail.owner !== me && detail.playing) apiRef.current?.pause()
    }
    const onKeyDown = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('player-active', onActive as EventListener)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('player-active', onActive as EventListener)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [me])

  // Appelé dans le geste : Safari iPad ne lance le son qu'à ce moment-là.
  function togglePlay() {
    if (sound !== 'ready') return
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    api().playPause()
  }
  function seekBar(i: number) {
    const b = Math.min(Math.max(i, 0), barCount - 1)
    // Hors de la boucle active : la boucle est désactivée (A et B gardés), sinon alphaTab bloquerait la position.
    if (leavesLoop(loop, looping, b)) {
      setLooping(false)
      api().playbackRange = null
      api().isLooping = false
      setMessage('Boucle désactivée.')
    }
    if (api().tickCache) api().tickPosition = barTicks(b).startTick
    setBar(b)
  }
  const restart = () => seekBar(looping && hasLoop ? loop.a! : 0)
  function changeSpeed(percent: number, announce = false) {
    setSpeed(percent)
    api().playbackSpeed = percent / 100
    if (announce) setMessage(`Tempo ${speedText(percent)}, ${bpm(score!.tempo, percent)} BPM.`)
  }
  function place(which: 'a' | 'b') {
    const next = placeBar(loop, which, bar)
    setLoop(next)
    if (which === 'b') setLooping(true)
    setMessage(which === 'a' ? `Début de boucle mesure ${next.a! + 1}.` : `Fin de boucle mesure ${next.b! + 1}. Boucle activée.`)
  }
  function toggleLoop() {
    setLooping(!looping)
    setMessage(looping ? 'Boucle désactivée.' : 'Boucle activée.')
  }
  function clearLoop() {
    setLoop({})
    setLooping(false)
    setMessage('Boucle effacée.')
  }
  function changeScale(s: number) {
    setScale(s)
    api().settings.display.scale = s / 100
    api().updateSettings()
    api().render()
    setMessage(`Taille ${s} %.`)
  }
  function showTrack(i: number) {
    setShown(i)
    // La surbrillance garde les temps de l'ancienne piste et alphaTab plante en la redessinant : on l'efface
    // (même temps au début et à la fin, clearPlaybackRangeHighlight ne suffit pas) ; reposée après le dessin.
    const first = tracks[i].staves[0].bars[0].voices[0].beats[0]
    api().highlightPlaybackRange(first, first)
    api().renderTracks([tracks[i]])
  }
  function toggle(kind: 'mute' | 'solo', i: number) {
    const list = kind === 'mute' ? mute : solo
    const next = list.map((v, j) => (j === i ? !v : v))
    if (kind === 'mute') {
      setMute(next)
      api().changeTrackMute([tracks[i]], next[i])
    } else {
      setSolo(next)
      api().changeTrackSolo([tracks[i]], next[i])
    }
    const name = trackName(tracks[i])
    setMessage(kind === 'mute' ? `${name} ${next[i] ? 'muette' : 'audible'}.` : `${name} ${next[i] ? 'en solo' : 'sans solo'}.`)
  }

  function onKey(event: KeyboardEvent) {
    const t = event.target
    if (event.defaultPrevented || !ready) return
    if (t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    if (event.metaKey || event.ctrlKey) {
      if (key === '+' || key === '=') changeScale(stepScale(scale, 1))
      else if (key === '-') changeScale(stepScale(scale, -1))
      else if (key === '0') changeScale(100)
      else return
      return event.preventDefault()
    }
    if (key === 'PageDown' || key === 'PageUp') {
      const s = scrollRef.current!
      s.scrollBy({ top: (key === 'PageDown' ? 1 : -1) * s.clientHeight * 0.9 })
      return event.preventDefault()
    }
    if (!active || !commonKey(key, event) || (event.repeat && [' ', 'l', 'Backspace'].includes(key))) return
    switch (key) {
      case ' ':
        togglePlay()
        break
      case '0':
      case 'à':
      case 'Home':
        restart()
        break
      case 'ArrowLeft':
      case 'ArrowRight':
        seekBar(bar + (key === 'ArrowLeft' ? -1 : 1))
        break
      case 'ArrowDown':
      case '-':
        changeSpeed(stepSpeed(speed, -1), true)
        break
      case 'ArrowUp':
      case '+':
      case '=':
        changeSpeed(stepSpeed(speed, 1), true)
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
    }
    event.preventDefault()
  }

  const changed = mute.some(Boolean) || solo.some(Boolean)
  const status = sound === 'loading' ? 'Préparation du son…' : sound === 'failed' ? soundFailure : `${tempo} BPM`
  const playLabel = playing ? 'Pause' : 'Lecture'

  return (
    <div className={`player gp${active ? ' active' : ''}`} onPointerDown={() => activate(me)}>
      <div className="gp-scroll" ref={scrollRef}>
        <div ref={hostRef} role="img" aria-label={ready ? `Partition, piste ${trackName(tracks[shown])}` : 'Partition'} />
        {!rendered && <p className="pane-message loading gp-loading">Chargement…</p>}
      </div>

      <div className="transport" role="toolbar" aria-label="Lecteur Guitar Pro">
        <div className="controls">
          <div className="group speed-group">
            <button className="speed-step" {...tip('Ralentir', '−')} disabled={!ready || speed <= speeds[0]} onClick={() => changeSpeed(stepSpeed(speed, -1))}>
              <Icon>
                <path d="M5 12h14" />
              </Icon>
            </button>
            <select aria-label="Vitesse" title={ready ? `${tempo} BPM` : undefined} value={speed} disabled={!ready} onChange={(e) => changeSpeed(Number(e.target.value))}>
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
            {ready && (
              <span className="gp-status" title={status}>
                {status}
              </span>
            )}
          </div>

          <div className="group transport-group">
            <button {...tip(looping && hasLoop ? 'Revenir au début de la boucle' : 'Revenir au début', '0')} disabled={!ready} onClick={restart}>
              <Icon>
                <path d="M5 5v14M19 12H9m4-5-5 5 5 5" />
              </Icon>
            </button>
            <button
              className="play-button"
              {...tip(playLabel, 'Espace')}
              title={sound === 'failed' ? soundFailure : `${playLabel} (Espace)`}
              disabled={!ready || sound !== 'ready'}
              onClick={togglePlay}
            >
              <Icon>{playing ? <path d="M8 5v14M16 5v14" strokeWidth="3.5" /> : <path d="M8 4.5v15l12-7.5z" fill="currentColor" />}</Icon>
            </button>
            <span className="time gp-count" title={ready ? `Mesure ${bar + 1} sur ${barCount}` : undefined}>
              {ready ? `${bar + 1} / ${barCount}` : '– / –'}
            </span>
          </div>

          <div className="group loop-group">
            <button className={`loop-point${loop.a !== undefined ? ' set' : ''}`} aria-label="Poser le début de boucle (A)" title="Poser le début de boucle (A)" disabled={!ready} onClick={() => place('a')}>
              A
            </button>
            <button className={`loop-point${hasLoop ? ' set' : ''}`} aria-label="Poser la fin de boucle (B)" title="Poser la fin de boucle (B)" disabled={!ready} onClick={() => place('b')}>
              B
            </button>
            <button className="loop-toggle" {...tip('Boucle', 'L')} aria-pressed={looping} disabled={!ready || !hasLoop} onClick={toggleLoop}>
              <Icon>
                <path d="m17 2 3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
              </Icon>
            </button>
            <button className={`pitch-button tracks-button${changed ? ' changed' : ''}`} aria-label="Pistes" title="Pistes" popoverTarget={popoverId} disabled={!ready}>
              <Icon>
                <path d="M3 6h14M3 10h14M3 14h14M3 18h10" strokeWidth="1.25" />
                <circle cx="18" cy="17" r="2.5" fill="currentColor" stroke="none" />
                <path d="M20.5 17V6" />
              </Icon>
            </button>
          </div>
        </div>
      </div>

      <div id={popoverId} popover="auto" className="loop-popover tracks-popover">
        {tracks.map((t, i) => {
          const name = trackName(t)
          return (
            <div key={i} className="adjust-row">
              <button className="track-name" aria-label={`Afficher ${name}`} aria-current={i === shown || undefined} onClick={() => showTrack(i)}>
                <span aria-hidden="true">{i === shown ? '✓' : ''}</span> {name}
              </button>
              <button className="track-toggle" aria-label={`Muet, ${name}`} aria-pressed={mute[i]} onClick={() => toggle('mute', i)}>
                M
              </button>
              <button className="track-toggle" aria-label={`Solo, ${name}`} aria-pressed={solo[i]} onClick={() => toggle('solo', i)}>
                S
              </button>
            </div>
          )
        })}
        <div className="adjust-row tracks-size">
          <span className="pitch-fine">Taille</span>
          <button {...tip('Taille plus petite', '⌘−')} disabled={scale <= 75} onClick={() => changeScale(stepScale(scale, -1))}>
            <Icon>
              <path d="M5 12h14" />
            </Icon>
          </button>
          <span className="pitch-value">{scale} %</span>
          <button {...tip('Taille plus grande', '⌘+')} disabled={scale >= 200} onClick={() => changeScale(stepScale(scale, 1))}>
            <Icon>
              <path d="M5 12h14M12 5v14" />
            </Icon>
          </button>
        </div>
      </div>

      <p className="visually-hidden" aria-live="polite">
        {message}
      </p>
    </div>
  )
}
