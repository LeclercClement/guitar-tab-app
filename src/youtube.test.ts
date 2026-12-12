import { expect, test } from 'vitest'
import { stepSpeed } from './player.ts'
import { parseStart, parseYouTube, youtubeError, youtubeSpeeds } from './youtube.ts'

test('lien YouTube : identifiant et position de départ', () => {
  const id = 'dQw4w9WgXcQ'
  expect(parseYouTube(`https://youtu.be/${id}?t=90`)).toEqual({ id, start: 90 })
  expect(parseYouTube(`https://www.youtube.com/watch?v=${id}&t=1m30s`)).toEqual({ id, start: 90 })
  expect(parseYouTube(`https://m.youtube.com/watch?feature=share&v=${id}`)).toEqual({ id, start: 0 })
  expect(parseYouTube(`https://youtube.com/shorts/${id}`)).toEqual({ id, start: 0 })
  expect(parseYouTube(`https://www.youtube-nocookie.com/embed/${id}?start=42`)).toEqual({ id, start: 42 })
  expect(parseYouTube(`  https://youtu.be/${id}\n`)).toEqual({ id, start: 0 })
  expect(parseYouTube('https://www.youtube.com/watch?v=court')).toBeUndefined()
  expect(parseYouTube(`https://vimeo.com/${id}`)).toBeUndefined()
  expect(parseYouTube('pas un lien')).toBeUndefined()
})

test('position de départ : secondes, minutes, heures', () => {
  expect(parseStart('42')).toBe(42)
  expect(parseStart('42s')).toBe(42)
  expect(parseStart('1h2m3s')).toBe(3723)
  expect(parseStart('abc')).toBe(0)
  expect(parseStart(null)).toBe(0)
})

test('vitesses YouTube : 25 à 100 %, pas voisin dans la liste', () => {
  const list = youtubeSpeeds([0.25, 0.5, 0.75, 1, 1.25, 2])
  expect(list).toEqual([25, 50, 75, 100])
  expect(youtubeSpeeds([])).toEqual([100])
  expect(stepSpeed(100, -1, list)).toBe(75)
  expect(stepSpeed(25, -1, list)).toBe(25)
  expect(stepSpeed(75, 1, list)).toBe(100)
  expect(stepSpeed(100, 1, list)).toBe(100)
})

test('erreurs YouTube', () => {
  expect([-1, 2, 100, 101, 150, 5].map(youtubeError)).toEqual(['offline', 'invalid', '100', '101', '101', 'other'])
})

test('liste de lecture et direct non reconnus', () => {
  expect(parseYouTube('https://www.youtube.com/embed/videoseries?list=PL123')).toBeUndefined()
  expect(parseYouTube('https://www.youtube.com/live/dQw4w9WgXcQ')).toBeUndefined()
})
