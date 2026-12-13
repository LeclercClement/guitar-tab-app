// Métronome de la barre du morceau : bouton, bulle de réglages, clics programmés sur l'horloge Web Audio.
import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from './VideoPlayer.tsx'
import { beatInterval, clampBpm, isAccented, maxBpm, minBpm, skipMissed, type MetronomeSettings } from './metronome.ts'
import { useCountsAsPractice } from './practice.ts'

// Clic court (50 ms) à l'instant `time` de l'horloge audio, au plus fort sans saturer.
function click(context: AudioContext, output: AudioNode, time: number, accented: boolean) {
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.frequency.value = accented ? 1500 : 1000
  gain.gain.setValueAtTime(accented ? 1 : 0.7, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05)
  osc.connect(gain).connect(output)
  osc.start(time)
  osc.stop(time + 0.05)
}

export default function Metronome({ settings, onChange }: { settings: MetronomeSettings; onChange: (s: MetronomeSettings) => void }) {
  const popoverId = useId()
  const [running, setRunning] = useState(false)
  useCountsAsPractice(running)
  const [failed, setFailed] = useState(typeof AudioContext === 'undefined')
  const [lit, setLit] = useState<'accent' | 'beat' | null>(null)
  const [draft, setDraft] = useState(String(settings.bpm))
  const [announce, setAnnounce] = useState('')
  const contextRef = useRef<AudioContext | null>(null)
  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  })
  const { bpm, accent, beats, volume } = settings

  const set = (patch: Partial<MetronomeSettings>) => {
    const next = { ...settings, ...patch }
    if (patch.bpm !== undefined) setDraft(String(next.bpm))
    if (JSON.stringify(next) !== JSON.stringify(settings)) onChange(next)
  }
  const commitDraft = () => set({ bpm: clampBpm(parseFloat(draft), bpm) })

  // Appelé dans le geste : sinon Safari iPad reste muet.
  function toggle() {
    if (running) {
      setRunning(false)
      contextRef.current?.suspend()
      setAnnounce('Métronome arrêté.')
      return
    }
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'
      contextRef.current ??= new window.AudioContext()
      contextRef.current.resume().catch(() => {
        setRunning(false)
        setFailed(true)
      })
      setRunning(true)
      setAnnounce(`Métronome démarré, ${bpm} BPM.`)
    } catch {
      setFailed(true)
    }
  }
  const toggleRef = useRef(toggle)
  useEffect(() => {
    toggleRef.current = toggle
  })

  // Programmation à l'avance (0,2 s) toutes les 25 ms : le tempo reste régulier même si la page est occupée.
  useEffect(() => {
    const context = contextRef.current
    if (!running || !context) return
    // Sortie propre à ce démarrage : la déconnecter coupe aussi les clics déjà programmés.
    const output = context.createGain()
    output.connect(context.destination)
    let alive = true
    let beat = 0
    let next = context.currentTime + 0.05
    const id = setInterval(() => {
      output.gain.value = settingsRef.current.volume
      ;({ next, beat } = skipMissed(next, beat, context.currentTime, beatInterval(settingsRef.current.bpm)))
      while (next < context.currentTime + 0.2) {
        const accented = isAccented(beat, settingsRef.current)
        click(context, output, next, accented)
        const delay = (next - context.currentTime) * 1000
        setTimeout(() => alive && setLit(accented ? 'accent' : 'beat'), delay)
        setTimeout(() => alive && setLit(null), delay + 100)
        next += beatInterval(settingsRef.current.bpm)
        beat++
      }
    }, 25)
    const stop = () => document.hidden && setRunning(false)
    document.addEventListener('visibilitychange', stop)
    return () => {
      alive = false
      clearInterval(id)
      output.disconnect()
      setLit(null)
      document.removeEventListener('visibilitychange', stop)
    }
  }, [running])

  useEffect(() => () => void contextRef.current?.close(), [])

  // K : marche/arrêt, sauf avec ⌘ ou ⌃, dans un champ ou un menu.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement
      if (event.metaKey || event.ctrlKey || event.defaultPrevented || event.repeat || event.key.toLowerCase() !== 'k') return
      if (target.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea, [contenteditable]')) return
      if (failed) return
      event.preventDefault()
      toggleRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [failed])

  const icon = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 3h6l4 18H5zM7 15h10M12 15l5-9" />
    </svg>
  )

  return (
    <>
      <button
        className={`icon-button metronome-button${running ? ' running' : ''}`}
        popoverTarget={popoverId}
        aria-label={running ? `Métronome, ${bpm} BPM, en marche` : 'Métronome'}
        title="Métronome (K)"
      >
        {running && <span className={`metronome-dot${lit ? ` ${lit}` : ''}`} aria-hidden="true" />}
        {icon}
        {running && <span className="metronome-bpm">{bpm}</span>}
      </button>
      <div id={popoverId} popover="auto" className="menu metronome-popover" role="dialog" aria-label="Métronome">
        <button className="filled-button metronome-start" onClick={toggle} disabled={failed} title={`${running ? 'Arrêter' : 'Démarrer'} (K)`}>
          {running ? 'Arrêter' : 'Démarrer'}
        </button>
        {failed && <p role="alert" className="secondary">Son indisponible sur cet appareil.</p>}
        <div className="metronome-row">
          <button className="icon-button" aria-label="Ralentir" disabled={bpm <= minBpm} onClick={() => set({ bpm: bpm - 1 })}>
            <Icon>
              <path d="M5 12h14" />
            </Icon>
          </button>
          <label>
            <input
              type="number"
              inputMode="numeric"
              min={minBpm}
              max={maxBpm}
              aria-label="Tempo"
              value={draft}
              onChange={(e) => {
                const value = Number(e.target.value)
                setDraft(e.target.value)
                if (Number.isInteger(value) && value >= minBpm && value <= maxBpm && value !== bpm) onChange({ ...settings, bpm: value })
              }}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitDraft()
                else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                  e.preventDefault()
                  set({ bpm: clampBpm(bpm + (e.key === 'ArrowUp' ? 1 : -1), bpm) })
                }
              }}
            />{' '}
            BPM
          </label>
          <button className="icon-button" aria-label="Accélérer" disabled={bpm >= maxBpm} onClick={() => set({ bpm: bpm + 1 })}>
            <Icon>
              <path d="M5 12h14M12 5v14" />
            </Icon>
          </button>
        </div>
        <label className="metronome-row">
          Accentuer le 1er temps
          <input type="checkbox" className="metronome-switch" {...{ switch: '' }} checked={accent} onChange={(e) => set({ accent: e.target.checked })} />
        </label>
        <label className="metronome-row">
          Volume
          <input
            type="range"
            className="metronome-volume"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            aria-valuetext={`${Math.round(volume * 100)} %`}
            onChange={(e) => set({ volume: Number(e.target.value) })}
          />
        </label>
        {accent && (
          <div className="metronome-row">
            Temps par mesure
            <div className="segmented" role="radiogroup" aria-label="Temps par mesure">
              {[2, 3, 4].map((n) => (
                <label key={n}>
                  <input type="radio" name={`${popoverId}-beats`} checked={beats === n} onChange={() => set({ beats: n })} />
                  <span>{n}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
    </>
  )
}
