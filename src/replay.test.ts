import { expect, test } from 'vitest'
import { drawReplay, dueLabel, importedSong, lateness, nextBox, isReplayed, playedLabel, replaceInPlan, replayList, replayOrder, type ReplayPlan, type Song } from './library.ts'
import { applyBackup, buildBackup, parseBackup } from './backup.ts'

const song = (name: string, status?: Song['status'], playedAt?: number): Song => ({ id: name, artist: 'A', name, files: [], importedAt: 0, status, playedAt })
const ids = (songs: Song[]) => songs.map((s) => s.id)

test('replayOrder : jamais rejoués d’abord (ordre bySong), puis la date la plus ancienne, Terminés seulement', () => {
  const songs = [song('D', 'done', 5), song('C', 'done'), song('X', 'learning'), song('B', 'done', 2), song('A', 'done'), song('Y')]
  expect(ids(replayOrder(songs))).toEqual(['A', 'C', 'B', 'D'])
})

test('replayList : ids gardés à leur place, morceau sorti remplacé, 0 à 2 Terminés', () => {
  const songs = [song('A', 'done', 1), song('B', 'done', 2), song('C', 'done', 3), song('D', 'done', 4)]
  const plan: ReplayPlan = { ids: ['C', 'A', 'B'], drawnAt: 10, skipped: [] }
  expect(ids(replayList(songs, plan))).toEqual(['C', 'A', 'B'])
  songs[1].status = 'learning'
  expect(ids(replayList(songs, plan))).toEqual(['C', 'A', 'D'])
  expect(ids(replayList(songs.slice(2), plan))).toEqual(['C', 'D'])
  songs[1].status = 'done'
  for (const n of [0, 1, 2]) expect(replayList(songs.slice(0, n), drawReplay(songs.slice(0, n), 0))).toHaveLength(n)
})

test('Autre morceau : suivant hors liste et hors écartés, écartés repris quand il ne reste rien', () => {
  const songs = ['A', 'B', 'C', 'D', 'E'].map((n, i) => song(n, 'done', i + 1))
  let plan = drawReplay(songs, 10)
  expect(plan.skipped).toEqual([])
  plan = replaceInPlan(songs, plan, 0)
  expect(plan).toMatchObject({ ids: ['D', 'B', 'C'], skipped: ['A'] })
  plan = replaceInPlan(songs, plan, 1)
  expect(plan).toMatchObject({ ids: ['D', 'E', 'C'], skipped: ['A', 'B'] })
  plan = replaceInPlan(songs, plan, 2)
  expect(plan).toMatchObject({ ids: ['D', 'E', 'A'], skipped: ['B', 'C'] })
  expect(drawReplay(songs, 20).skipped).toEqual([])
})

test('ligne cochée si playedAt >= drawnAt', () => {
  const plan: ReplayPlan = { ids: [], drawnAt: 10, skipped: [] }
  expect(isReplayed(song('A', 'done', 10), plan)).toBe(true)
  expect(isReplayed(song('A', 'done', 9), plan)).toBe(false)
  expect(isReplayed(song('A', 'done'), plan)).toBe(false)
})

test('playedLabel en jours calendaires locaux', () => {
  const now = new Date(2026, 5, 15, 0, 30).getTime()
  const ago = (days: number) => new Date(2026, 5, 15 - days, 12).getTime()
  expect(playedLabel(undefined, now)).toBe('Jamais rejoué')
  expect(playedLabel(now - 60_000, now)).toBe('Joué aujourd’hui')
  expect(playedLabel(new Date(2026, 5, 14, 23, 30).getTime(), now)).toBe('Joué hier')
  expect(playedLabel(ago(2), now)).toBe('Joué il y a 2 jours')
  expect(playedLabel(ago(13), now)).toBe('Joué il y a 13 jours')
  expect(playedLabel(ago(14), now)).toBe('Joué il y a 2 semaines')
  expect(playedLabel(ago(59), now)).toBe('Joué il y a 8 semaines')
  expect(playedLabel(ago(60), now)).toBe('Joué il y a 2 mois')
  expect(playedLabel(ago(364), now)).toBe('Joué il y a 12 mois')
  expect(playedLabel(ago(365), now)).toBe('Joué il y a plus d’un an')
  expect(playedLabel(now + 86_400_000 * 3, now)).toBe('Joué aujourd’hui')
})

test('playedAt : sauvegardé, relu, appliqué et gardé au réimport', () => {
  const a = song('A', 'done', 42)
  const backup = parseBackup(buildBackup([a])).songs
  expect(backup.A.playedAt).toBe(42)
  expect(applyBackup([song('A', 'done')], backup, [])[0].playedAt).toBe(42)
  expect(importedSong({ id: 'A', artist: 'A', name: 'A', tabs: [] }, a, [], undefined).playedAt).toBe(42)
})

test('nextBox : monte de 1 jusqu’à 4, retombe à 0 à revoir, part de 1 sans boîte', () => {
  expect([undefined, 0, 1, 3, 4].map((b) => nextBox(b, false))).toEqual([1, 1, 2, 4, 4])
  expect(nextBox(3, true)).toBe(0)
})

test('replayOrder : à retard relatif égal la bibliothèque, sinon le plus en retard sur son échéance', () => {
  const day = 86_400_000
  const now = 100 * day
  const again = { ...song('Again', 'done', now - 4 * day), box: 0 } // 4/3
  const mastered = { ...song('Mastered', 'done', now - 42 * day), box: 4 } // 42/60
  const legacy = song('Legacy', 'done', now - 10 * day) // sans boîte : 10/7
  const never = song('Never', 'done')
  expect(ids(replayOrder([mastered, again, legacy, never], now))).toEqual(['Never', 'Legacy', 'Again', 'Mastered'])
  expect(lateness(never, now)).toBe(Infinity)
})

test('dueLabel selon la boîte', () => {
  expect([0, 1, 2, 3, 4, undefined].map((box) => dueLabel({ ...song('A', 'done', 1), box }))).toEqual([
    'Revient dans 3 jours',
    'Revient dans 1 semaine',
    'Revient dans 2 semaines',
    'Revient dans 1 mois',
    'Revient dans 2 mois',
    'Revient dans 1 semaine',
  ])
})

test('box : sauvegardée, relue, appliquée et gardée au réimport', () => {
  const a = { ...song('A', 'done', 42), box: 3 }
  const backup = parseBackup(buildBackup([a])).songs
  expect(backup.A.box).toBe(3)
  expect(applyBackup([song('A', 'done')], backup, [])[0].box).toBe(3)
  expect(importedSong({ id: 'A', artist: 'A', name: 'A', tabs: [] }, a, [], undefined).box).toBe(3)
})
