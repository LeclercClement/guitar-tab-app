// Journal de jeu (fiche tableau-de-bord) : le temps compte pendant qu'un lecteur ou le métronome joue sur
// l'écran du morceau, onglet visible. Il s'écrit dans le morceau à la pause, en arrière-plan, à la fermeture
// et au plus toutes les 60 s.
import { useCallback, useEffect, useState } from 'react'
import { today } from './guitars.ts'
import type { Song } from './library.ts'
import { updateSong } from './storage.ts'

export type PracticeLog = Record<string, number> // secondes par jour local

// Horloge : additionne le temps où au moins une source joue et la page est visible.
export class PracticeClock {
  private sources = new Set<object>()
  private since: number | null = null
  private pending: PracticeLog = {}
  private visible = true
  private now: () => number
  constructor(now = Date.now) {
    this.now = now
  }
  set(source: object, on: boolean) {
    this.settle()
    if (on) this.sources.add(source)
    else this.sources.delete(source)
    this.resume()
  }
  setVisible(visible: boolean) {
    this.settle()
    this.visible = visible
    this.resume()
  }
  get running() {
    return this.since !== null
  }
  // Temps accumulé depuis le dernier appel (null s'il n'y en a pas) ; l'horloge continue.
  take(): PracticeLog | null {
    this.settle()
    this.resume()
    const pending = this.pending
    this.pending = {}
    return Object.keys(pending).length ? pending : null
  }
  private settle() {
    if (this.since === null) return
    const day = today(new Date(this.since)) // une séance à cheval sur minuit compte pour le jour où elle a commencé
    this.pending[day] = (this.pending[day] ?? 0) + (this.now() - this.since) / 1000
    this.since = null
  }
  private resume() {
    if (this.sources.size && this.visible) this.since = this.now()
  }
}

// Ajoute des secondes au journal (en secondes entières), sans modifier l'original.
export function addPractice(log: PracticeLog | undefined, add: PracticeLog): PracticeLog {
  const next = { ...log }
  for (const [day, seconds] of Object.entries(add)) next[day] = Math.round((next[day] ?? 0) + seconds)
  return next
}

let current: PracticeClock | null = null
let onPause: (() => void) | undefined // écrit le journal dès que plus rien ne joue

// Écran du morceau : tient l'horloge et écrit le journal.
export function usePracticeLog(song: Song) {
  const [clock] = useState(() => new PracticeClock())
  const flush = useCallback(() => {
    const add = clock.take()
    if (add) updateSong(song, (stored) => ({ practice: addPractice(stored.practice, add) }), true).catch(() => {})
  }, [clock, song])
  useEffect(() => {
    current = clock
    clock.setVisible(document.visibilityState === 'visible')
    const onVisibility = () => {
      clock.setVisible(document.visibilityState === 'visible')
      flush()
    }
    document.addEventListener('visibilitychange', onVisibility)
    const timer = setInterval(() => clock.running && flush(), 60_000)
    onPause = flush
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      clearInterval(timer)
      if (current === clock) current = null
      onPause = undefined
      flush()
    }
  }, [clock, flush])
}

// Dans chaque lecteur et le métronome : le temps compte tant que `playing` est vrai.
export function useCountsAsPractice(playing: boolean) {
  useEffect(() => {
    const clock = current
    if (!playing || !clock) return
    const me = {}
    clock.set(me, true)
    return () => {
      clock.set(me, false)
      if (!clock.running) onPause?.()
    }
  }, [playing])
}
