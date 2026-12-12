import { expect, test } from 'vitest'
import { bpm, defaultTrack, fitGpSettings, leavesLoop, placeBar, stepScale } from './gp.ts'

const track = (isPercussion: boolean, isStringed: boolean) => ({ isPercussion, staves: [{ isStringed }] })

test('piste par défaut : première à cordes non percussive, sinon la première', () => {
  expect(defaultTrack([track(true, false), track(false, false), track(false, true)])).toBe(2)
  expect(defaultTrack([track(true, true), track(false, true)])).toBe(1)
  expect(defaultTrack([track(true, false), track(false, false)])).toBe(0)
  expect(defaultTrack([])).toBe(0)
})

test('boucle par mesures : A, B, même mesure, échange, B sans A', () => {
  expect(placeBar({}, 'a', 11)).toEqual({ a: 11 })
  expect(placeBar({ a: 11 }, 'b', 14)).toEqual({ a: 11, b: 14 })
  expect(placeBar({ a: 11 }, 'b', 11)).toEqual({ a: 11, b: 11 })
  expect(placeBar({ a: 11 }, 'b', 5)).toEqual({ a: 5, b: 11 })
  expect(placeBar({ a: 11, b: 14 }, 'a', 20)).toEqual({ a: 14, b: 20 })
  expect(placeBar({}, 'b', 7)).toEqual({ a: 0, b: 7 })
})

test('BPM et taille', () => {
  expect(bpm(120, 75)).toBe(90)
  expect(bpm(97, 50)).toBe(49)
  expect(stepScale(100, 1)).toBe(125)
  expect(stepScale(200, 1)).toBe(200)
  expect(stepScale(75, -1)).toBe(75)
})

test('leavesLoop : seulement hors de la boucle active', () => {
  expect(leavesLoop({ a: 2, b: 4 }, true, 1)).toBe(true)
  expect(leavesLoop({ a: 2, b: 4 }, true, 5)).toBe(true)
  expect(leavesLoop({ a: 2, b: 4 }, true, 2)).toBe(false)
  expect(leavesLoop({ a: 2, b: 4 }, true, 4)).toBe(false)
  expect(leavesLoop({ a: 2, b: 4 }, false, 7)).toBe(false)
  expect(leavesLoop({ a: 2 }, true, 7)).toBe(false)
})

test('réglages Guitar Pro retrouvés : ce qui ne colle plus est remplacé par la valeur par défaut', () => {
  const saved = { speed: 72, scale: 300, track: 1, mute: [true, false], solo: [false, true], loop: { a: 2, b: 5 }, looping: true }
  expect(fitGpSettings(saved, 2, 10, 0)).toEqual({ ...saved, speed: 70, scale: 200 })
  const fit = fitGpSettings(saved, 3, 4, 2) // une piste de plus, partition plus courte
  expect(fit).toMatchObject({ track: 1, mute: [false, false, false], solo: [false, false, false], loop: {}, looping: false })
  expect(fitGpSettings({ track: 5 }, 2, 10, 1).track).toBe(1)
  expect(fitGpSettings(undefined, 1, 1, 0)).toEqual({ speed: 100, scale: 100, track: 0, mute: [false], solo: [false], loop: {}, looping: false })
})
