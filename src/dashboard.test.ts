import { expect, test } from 'vitest'
import {
  artistRanking,
  artistToWork,
  donePercent,
  doneByMonth,
  doneThisYear,
  favoriteArtist,
  learningSongs,
  practiceLabel,
  toRefresh,
  topPlayed,
  workSpeed,
} from './dashboard.ts'
import type { Song } from './library.ts'

const song = (id: string, fields: Partial<Song> = {}): Song => ({ id, artist: id.split('/')[0], name: id.split('/')[1] ?? id, files: [], importedAt: 0, ...fields })
const at = (day: string) => new Date(`${day}T12:00:00`).getTime()

test('donePercent : les Plus tard sont exclus ; rien sans morceau', () => {
  expect(donePercent([song('a', { status: 'done' }), song('b'), song('c', { status: 'later' }), song('d', { status: 'learning' })])).toEqual({ done: 1, total: 3, percent: 33 })
  expect(donePercent([song('c', { status: 'later' })])).toBeNull()
})

test('doneThisYear : seuls les Terminés datés', () => {
  const songs = [song('a', { status: 'done', statusAt: at('2026-12-02') }), song('b', { status: 'done', statusAt: at('2026-03-02') }), song('c', { status: 'done' }), song('d', { status: 'learning', statusAt: at('2026-12-02') }), song('e', { status: 'done', statusAt: at('2025-12-02') })]
  expect(doneThisYear(songs, '2026-12-13')).toEqual({ year: 2, month: 1 })
})

test('workSpeed : la plus haute vitesse retenue, absente sans réglage', () => {
  expect(workSpeed(song('a', { settings: { 'a.mp4': { speed: 70 }, 'a.gp': { speed: 85 }, 'a.pdf': { page: 2 } } }))).toBe(85)
  expect(workSpeed(song('a', { settings: { 'a.pdf': { page: 2 } } }))).toBeUndefined()
  expect(workSpeed(song('a'))).toBeUndefined()
})

test('learningSongs : le dernier joué en premier, puis le dernier passé En cours', () => {
  const songs = [song('A/x', { status: 'learning', statusAt: 1 }), song('A/y', { status: 'learning', statusAt: 2 }), song('A/z', { status: 'learning', practice: { '2026-12-01': 10 } }), song('A/w', { status: 'done' })]
  expect(learningSongs(songs).map((s) => s.name)).toEqual(['z', 'y', 'x'])
})

test('artistes : classement, préféré, à travailler ; Sans artiste exclu des distinctions', () => {
  const songs = [
    song('Eagles/a', { status: 'done' }),
    song('Eagles/b', { status: 'done' }),
    song('Eagles/c'),
    song('Dire Straits/a', { status: 'done' }),
    song('Dire Straits/b', { status: 'learning' }),
    song('Dire Straits/c'),
    song('Dire Straits/d', { status: 'later' }),
    { ...song('x/solo', { status: 'done' }), artist: '' },
    { ...song('x/solo2', { status: 'done' }), artist: '' },
    { ...song('x/solo3', { status: 'done' }), artist: '' },
    { ...song('x/solo4'), artist: '' },
    { ...song('x/solo5'), artist: '' },
    { ...song('x/solo6'), artist: '' },
  ]
  const ranking = artistRanking(songs)
  expect(ranking.map((a) => [a.artist, a.done, a.total])).toEqual([['', 3, 6], ['Eagles', 2, 3], ['Dire Straits', 1, 3]])
  expect(favoriteArtist(ranking)?.artist).toBe('Eagles')
  expect(artistToWork(ranking)?.artist).toBe('Dire Straits')
  expect(favoriteArtist([])).toBeUndefined()
})

test('topPlayed : les 30 derniers jours seulement', () => {
  const songs = [song('A/a', { practice: { '2026-12-13': 60, '2026-11-01': 9999 } }), song('A/b', { practice: { '2026-11-14': 120 } }), song('A/c')]
  expect(topPlayed(songs, '2026-12-13').map((p) => [p.song.name, p.seconds])).toEqual([['b', 120], ['a', 60]])
})

test('doneByMonth : 12 mois glissants, Terminés sans date exclus', () => {
  const songs = [song('a', { status: 'done', statusAt: at('2026-12-02') }), song('b', { status: 'done', statusAt: at('2026-01-02') }), song('c', { status: 'done', statusAt: at('2025-12-31') }), song('d', { status: 'done' })]
  const months = doneByMonth(songs, '2026-12-13')
  expect(months).toHaveLength(12)
  expect(months[0]).toEqual({ month: '2026-01', count: 1 })
  expect(months[11]).toEqual({ month: '2026-12', count: 1 })
  expect(months.reduce((n, m) => n + m.count, 0)).toBe(2)
})

test('toRefresh : Terminés jamais rejoués puis ceux dont l’échéance est passée', () => {
  const now = at('2026-12-13')
  const songs = [song('A/a', { status: 'done', playedAt: at('2026-12-01'), box: 2 }), song('A/b', { status: 'done', playedAt: at('2026-06-01') }), song('A/c', { status: 'done' }), song('A/d', { playedAt: at('2026-01-01') })]
  expect(toRefresh(songs, now).map((s) => s.name)).toEqual(['c', 'b'])
})

test('practiceLabel', () => {
  expect([0, 45, 720, 3900, 43200].map(practiceLabel)).toEqual(['–', '45\u00a0s', '12\u00a0min', '1\u00a0h\u00a005', '12\u00a0h'])
})
