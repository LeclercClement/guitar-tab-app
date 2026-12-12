import { expect, test } from 'vitest'
import { beatInterval, clampBpm, isAccented, skipMissed, storedMetronome } from './metronome.ts'

test('tempo ramené aux bornes, valeur précédente si invalide', () => {
  expect(clampBpm(10, 80)).toBe(30)
  expect(clampBpm(300, 80)).toBe(250)
  expect(clampBpm(90.6, 80)).toBe(91)
  expect(clampBpm(NaN, 80)).toBe(80)
  expect(clampBpm(0, 80)).toBe(30)
})

test('intervalle en secondes', () => {
  expect(beatInterval(60)).toBe(1)
  expect(beatInterval(120)).toBe(0.5)
})

test('accent sur le 1er temps de chaque mesure, seulement si activé', () => {
  const s = { bpm: 80, accent: true, beats: 3, volume: 1 }
  expect([0, 1, 2, 3, 4, 5, 6].map((b) => isAccented(b, s))).toEqual([true, false, false, true, false, false, true])
  expect(isAccented(0, { ...s, accent: false })).toBe(false)
})

test('réglages enregistrés : défauts et valeurs abîmées', () => {
  expect(storedMetronome(undefined)).toEqual({ bpm: 80, accent: false, beats: 4, volume: 1 })
  expect(storedMetronome({ bpm: 500, accent: true, beats: 7, volume: 3 })).toEqual({ bpm: 250, accent: true, beats: 4, volume: 1 })
  expect(storedMetronome({ bpm: 90, accent: false, beats: 4, volume: 0.4 }).volume).toBe(0.4)
})

test('temps passés sautés, temps à venir gardés', () => {
  expect(skipMissed(10, 0, 9, 0.5)).toEqual({ next: 10, beat: 0 })
  expect(skipMissed(10, 4, 11.2, 0.5)).toEqual({ next: 11.5, beat: 7 })
})
