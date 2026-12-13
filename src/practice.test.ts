import { expect, test } from 'vitest'
import { addPractice, PracticeClock } from './practice.ts'

test('PracticeClock : compte seulement quand une source joue et que la page est visible', () => {
  let now = new Date(2026, 11, 13, 10).getTime()
  const clock = new PracticeClock(() => now)
  const video = {}
  const metronome = {}
  now += 5000
  expect(clock.take()).toBeNull() // rien ne joue
  clock.set(video, true)
  now += 10_000
  clock.set(metronome, true) // deux sources : le temps ne double pas
  now += 10_000
  clock.setVisible(false)
  now += 60_000 // en arrière-plan : ne compte pas
  clock.setVisible(true)
  now += 5000
  clock.set(video, false)
  clock.set(metronome, false)
  now += 30_000
  expect(clock.take()).toEqual({ '2026-12-13': 25 })
  expect(clock.running).toBe(false)
  expect(clock.take()).toBeNull()
})

test('PracticeClock : take vide le compteur sans arrêter la lecture', () => {
  let now = new Date(2026, 11, 13, 10).getTime()
  const clock = new PracticeClock(() => now)
  clock.set({}, true)
  now += 60_000
  expect(clock.take()).toEqual({ '2026-12-13': 60 })
  now += 30_000
  expect(clock.take()).toEqual({ '2026-12-13': 30 })
})

test('addPractice : additionne en secondes entières sans modifier l’original', () => {
  const log = { '2026-12-12': 10 }
  expect(addPractice(log, { '2026-12-12': 4.6, '2026-12-13': 20.2 })).toEqual({ '2026-12-12': 15, '2026-12-13': 20 })
  expect(log).toEqual({ '2026-12-12': 10 })
  expect(addPractice(undefined, { '2026-12-13': 1 })).toEqual({ '2026-12-13': 1 })
})
