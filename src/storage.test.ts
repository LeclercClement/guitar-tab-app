import { afterEach, expect, test } from 'vitest'
import { setAgain, setPlayed } from './storage.ts'
import type { Song } from './library.ts'

afterEach(() => localStorage.clear())

// jsdom n'a pas d'IndexedDB : l'écriture est simulée, comme updateSong l'applique au morceau en mémoire.
const update = async (song: Song, patch: (stored: Song) => Partial<Song>) => void Object.assign(song, patch(song))

test('setPlayed : cocher enregistre maintenant, décocher remet la date précédente', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: 5 }
  expect((await setPlayed(song, true, update)).playedAt).toBeGreaterThan(5)
  expect((await setPlayed(song, false, update)).playedAt).toBe(5)
  expect(song.playedAt).toBe(5)
  expect(localStorage.getItem('playedPrevious')).toBe('{}')
})

test('setPlayed : décocher un morceau jamais rejoué retire la date', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0 }
  await setPlayed(song, true, update)
  expect((await setPlayed(song, false, update)).playedAt).toBeUndefined()
  expect(song.playedAt).toBeUndefined()
})

test('setPlayed : cocher puis décocher sans attendre remet la date précédente', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: 5 }
  const checking = setPlayed(song, true, update)
  expect((await setPlayed({ ...song }, false, update)).playedAt).toBe(5)
  await checking
})

test('setPlayed et setAgain : la boîte monte, retombe à 0 avec « À revoir », et revient à celle d’avant en décochant', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: 5, box: 2 }
  await setPlayed(song, true, update)
  expect(song.box).toBe(3)
  await setAgain(song, true, update)
  expect(song.box).toBe(0)
  await setAgain(song, false, update)
  expect(song.box).toBe(3)
  await setAgain(song, true, update)
  await setPlayed(song, false, update)
  expect(song).toMatchObject({ playedAt: 5, box: 2 })
})

test('setPlayed : une date retenue avant la répétition espacée se remet encore', async () => {
  localStorage.setItem('playedPrevious', JSON.stringify({ A: 5 }))
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: 9, box: 1 }
  await setPlayed(song, false, update)
  expect(song).toMatchObject({ playedAt: 5, box: 1 })
})
