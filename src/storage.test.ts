import { afterEach, expect, test } from 'vitest'
import { setPlayed } from './storage.ts'
import type { Song } from './library.ts'

afterEach(() => localStorage.clear())

// jsdom n'a pas d'IndexedDB : l'écriture est simulée, comme updateSong l'applique au morceau en mémoire.
const update = async (song: Song, patch: (stored: Song) => Partial<Song>) => void Object.assign(song, patch(song))

test('setPlayed : cocher enregistre maintenant, décocher remet la date précédente', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: 5 }
  expect(await setPlayed(song, true, update)).toBeGreaterThan(5)
  expect(await setPlayed(song, false, update)).toBe(5)
  expect(song.playedAt).toBe(5)
  expect(localStorage.getItem('playedPrevious')).toBe('{}')
})

test('setPlayed : décocher un morceau jamais rejoué retire la date', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0 }
  await setPlayed(song, true, update)
  expect(await setPlayed(song, false, update)).toBeUndefined()
  expect(song.playedAt).toBeUndefined()
})

test('setPlayed : cocher puis décocher sans attendre remet la date précédente', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: 5 }
  const checking = setPlayed(song, true, update)
  expect(await setPlayed({ ...song }, false, update)).toBe(5)
  await checking
})
