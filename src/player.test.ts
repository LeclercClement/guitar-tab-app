import { expect, test } from 'vitest'
import {
  fitVideoSettings,
  nearestSpeed,
  addMarker,
  currentMarker,
  markerName,
  markerSection,
  nextMarker,
  nudgeMarker,
  previousMarker,
  centsText,
  commonKey,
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
} from './player.ts'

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

test('hauteur : bornes, textes affichés, dits et aide capo', () => {
  expect(stepSemitones(12, 1)).toBe(12)
  expect(stepSemitones(-12, -1)).toBe(-12)
  expect(stepSemitones(0, -1)).toBe(-1)
  expect(stepCents(50, 1)).toBe(50)
  expect(stepCents(-45, -1)).toBe(-50)
  expect(stepCents(10, 1)).toBe(15)
  expect(pitchText(0, 0)).toBe('0')
  expect(pitchText(2, 0)).toBe('+2')
  expect(pitchText(-1, 0)).toBe('−1')
  expect(pitchText(0, -30)).toBe('−0,3')
  expect(pitchText(2, 15)).toBe('+2,2')
  expect(pitchText(-12, -50)).toBe('−12,5')
  expect(pitchText(1, -5)).toBe('+1,0')
  expect(pitchText(-2, 5)).toBe('−2,0')
  expect(semitonesText(2)).toBe('+2 demi-tons')
  expect(semitonesText(-1)).toBe('−1 demi-ton')
  expect(centsText(15)).toBe('+15 cents')
  expect(spokenPitch(2, 0)).toBe('plus 2 demi-tons')
  expect(spokenPitch(-1, 15)).toBe('moins 1 demi-ton, plus 15 cents')
  expect(spokenPitch(0, 0)).toBe('0 demi-ton')
  expect(pitchHelp(0)).toBe("Son d'origine")
  expect(pitchHelp(2)).toBe('Comme un capo en case 2, ou pour jouer en accordage standard une vidéo accordée 2 demi-tons plus bas')
  expect(pitchHelp(-1)).toBe('Pour jouer sans capo une vidéo jouée avec un capo en case 1, ou avec une guitare accordée 1 demi-ton plus bas')
})

test('repères : ajout trié, refus à moins de 0,5 s', () => {
  const one = addMarker([], 40)
  expect(one).toEqual({ markers: [{ time: 40 }], index: 0, added: true })
  const two = addMarker(one.markers, 12)
  expect(two.markers.map((m) => m.time)).toEqual([12, 40])
  expect(two.index).toBe(0)
  expect(addMarker(two.markers, 40.3)).toEqual({ markers: two.markers, index: 1, added: false })
})

test('repères : précédent, suivant, section, décalage, nom', () => {
  const markers = [{ time: 12, name: 'Intro' }, { time: 41 }, { time: 83 }]
  expect(previousMarker(markers, 41.5)).toBe(0) // section à peine entamée : celle d'avant
  expect(previousMarker(markers, 43)).toBe(1)
  expect(previousMarker(markers, 12.5)).toBe(-1)
  expect(nextMarker(markers, 41)).toBe(2)
  expect(nextMarker(markers, 90)).toBe(-1)
  expect(currentMarker(markers, 50)).toBe(1)
  expect(currentMarker(markers, 5)).toBe(-1)
  expect(markerSection(markers, 1, 245)).toEqual({ a: 41, b: 83 })
  expect(markerSection(markers, 2, 245)).toEqual({ a: 83, b: 245 })
  expect(markerSection([{ time: 245 }], 0, 245)).toEqual({ a: 244.5, b: 245 })
  expect(nudgeMarker(markers, 1, 0.1, 245)[1].time).toBe(41.1)
  expect(nudgeMarker([{ time: 0.05 }], 0, -0.1, 245)[0].time).toBe(0)
  expect(nudgeMarker([{ time: 10 }, { time: 10.5 }], 0, 0.1, 245)[0].time).toBe(10)
  expect(markerName(markers[0])).toBe('Intro')
  expect(markerName(markers[2])).toBe('1:23')
})

test('touches communes aux deux lecteurs', () => {
  const plain = { shiftKey: false, altKey: false }
  expect(commonKey(' ', plain)).toBe(true)
  expect(commonKey('a', plain)).toBe(true)
  expect(commonKey('m', plain)).toBe(false)
  expect(commonKey('ArrowUp', { ...plain, shiftKey: true })).toBe(false)
  expect(commonKey('ArrowLeft', { ...plain, altKey: true })).toBe(false)
  expect(commonKey('ArrowLeft', plain)).toBe(true)
})

test('réglages vidéo retrouvés : ce qui ne colle plus est remplacé par la valeur par défaut', () => {
  const saved = { speed: 75, semis: 2, cents: 15, loop: { a: 10, b: 20 }, looping: true }
  expect(fitVideoSettings(saved, undefined, 60)).toEqual(saved)
  expect(nearestSpeed(75, [25, 50, 100])).toBe(50) // YouTube : la plus proche disponible
  expect(fitVideoSettings(saved, undefined, 15)).toMatchObject({ loop: {}, looping: false }) // vidéo plus courte
  expect(fitVideoSettings({ semis: 20, cents: -80, loop: { a: 5 }, looping: true })).toMatchObject({ semis: 12, cents: -50, loop: { a: 5 }, looping: false })
  expect(fitVideoSettings(undefined)).toEqual({ speed: 100, semis: 0, cents: 0, loop: {}, looping: false })
})
