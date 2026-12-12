import { expect, test } from 'vitest'
import { formatTime, frameTarget, placeLoopPoint, positionText, speeds, speedText, spokenTime, stepSpeed } from './player.ts'

test('vitesse : 25 à 100 % par pas de 5', () => {
  expect(speeds).toHaveLength(16)
  expect([speeds[0], speeds[15]]).toEqual([25, 100])
  expect(stepSpeed(75, -1)).toBe(70)
  expect(stepSpeed(100, 1)).toBe(100)
  expect(stepSpeed(25, -1)).toBe(25)
  expect(speedText(75)).toBe('75 %')
})

test('boucle A-B : rangement, écart minimal, échange, B sans A', () => {
  const d = 245
  expect(placeLoopPoint({}, 'a', 83, d)).toEqual({ a: 83 })
  expect(placeLoopPoint({ a: 83 }, 'b', 91, d)).toEqual({ a: 83, b: 91 })
  expect(placeLoopPoint({}, 'b', 91, d)).toEqual({ a: 0, b: 91 })
  expect(placeLoopPoint({}, 'b', 0, d)).toEqual({ a: 0, b: 0.5 })
  // B trop près de A : B = A + 0,5 s ; A trop près de B : A = B - 0,5 s.
  expect(placeLoopPoint({ a: 83 }, 'b', 83.2, d)).toEqual({ a: 83, b: 83.5 })
  expect(placeLoopPoint({ a: 10, b: 91 }, 'a', 90.8, d)).toEqual({ a: 90.5, b: 91 })
  // Poser A après B, ou B avant A : échange.
  expect(placeLoopPoint({ a: 83, b: 91 }, 'a', 100, d)).toEqual({ a: 91, b: 100 })
  expect(placeLoopPoint({ a: 83, b: 91 }, 'b', 60, d)).toEqual({ a: 60, b: 83 })
  // Bornes de la vidéo.
  expect(placeLoopPoint({ a: 244.8 }, 'b', 244.9, d)).toEqual({ a: 244.5, b: 245 })
  expect(placeLoopPoint({ a: 1, b: 2 }, 'a', -3, d)).toEqual({ a: 0, b: 2 })
})

test('temps affichés', () => {
  expect(formatTime(83.4)).toBe('1:23')
  expect(formatTime(5)).toBe('0:05')
  expect(formatTime(83.44, true)).toBe('1:23,4')
  expect(formatTime(59.96, true)).toBe('1:00,0')
  expect(formatTime(NaN)).toBe('–:––')
})

test('temps lus par VoiceOver', () => {
  expect(spokenTime(45.7)).toBe('45 secondes')
  expect(spokenTime(1)).toBe('1 seconde')
  expect(spokenTime(60)).toBe('1 minute')
  expect(spokenTime(3723)).toBe('1 heure 2 minutes 3')
  expect(positionText(83, 245)).toBe('1 minute 23 sur 4 minutes 5')
})

test('image par image : milieu de l’image voisine', () => {
  const f = 0.04
  expect(frameTarget(0, f, 1)).toBeCloseTo(0.06)
  expect(frameTarget(0, f, -1)).toBe(0)
  expect(frameTarget(0.4, f, 1)).toBeCloseTo(0.46) // sur une frontière
  expect(frameTarget(0.4, f, -1)).toBeCloseTo(0.38)
  expect(frameTarget(0.42, f, 1)).toBeCloseTo(0.46) // au milieu d’une image
  expect(frameTarget(0.42, f, -1)).toBeCloseTo(0.38)
})
