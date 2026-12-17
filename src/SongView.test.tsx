import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import SongView from './SongView.tsx'
import { updateSong } from './storage.ts'
import type { Song } from './library.ts'

afterEach(cleanup)

// jsdom n'a pas d'IndexedDB : updateSong n'applique le changement qu'en mémoire.
vi.mock('./storage.ts', async (original) => ({
  ...(await original<typeof import('./storage.ts')>()),
  updateSong: vi.fn(async (song: Song, patch: (s: Song) => Partial<Song>) => void Object.assign(song, patch(song))),
}))

const file = (name: string) => ({ name, size: 1, lastModified: 1, type: '' })

// jsdom n'a pas d'OPFS : la lecture de la tablature échoue, comme un fichier absent.
test('lien YouTube invalide et deux tablatures : sélecteur, séparateur, fichier absent signalé', async () => {
  const song: Song = {
    id: 'Eagles/Hotel California',
    artist: 'Eagles',
    name: 'Hotel California',
    files: [file('Hotel California - solo.pdf'), file('Hotel California.gp')],
    youtubeUrl: 'https://youtu.be/abc',
    importedAt: 0,
  }
  render(<SongView song={song} onBack={() => {}} />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hotel California · Eagles')
  expect(document.title).toBe('Hotel California – Eagles')
  expect(screen.getByRole('radio', { name: 'Solo' })).toHaveProperty('checked', true)
  expect(screen.getByRole('radio', { name: 'Guitar Pro' })).toBeTruthy()
  expect(screen.getByText('Lien YouTube invalide')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Ouvrir dans YouTube' })).toBeNull()
  expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('50')
  expect(await screen.findByText(/Fichier introuvable/)).toBeTruthy()
})

test('morceau vide', () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0 }
  render(<SongView song={song} onBack={() => {}} />)
  expect(screen.getByText('Ce morceau ne contient ni tablature ni vidéo.')).toBeTruthy()
  expect(screen.queryByRole('separator')).toBeNull()
})

test('hors connexion : message sans lien, puis « Réessayer » relance le lecteur', () => {
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  window.YT = {
    Player: function () {
      return { destroy() {} }
    } as never,
  }
  const song: Song = { id: 'A/B', artist: 'A', name: 'B', files: [], youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ', importedAt: 0 }
  render(<SongView song={song} onBack={() => {}} />)
  expect(screen.getByText('Hors connexion')).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Ouvrir dans YouTube' })).toBeNull()
  onLine.mockReturnValue(true)
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(screen.queryByText('Hors connexion')).toBeNull()
  expect(screen.getByRole('link', { name: 'Ouvrir dans YouTube' })).toBeTruthy()
  onLine.mockRestore()
  delete window.YT
})

test('case « Joué » : seulement pour un morceau Terminé, cochée si la lecture date d’aujourd’hui', () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0, playedAt: Date.now() }
  render(<SongView song={song} onBack={() => {}} />)
  expect(screen.queryByRole('checkbox', { name: 'Joué aujourd’hui' })).toBeNull()
  cleanup()
  render(<SongView song={{ ...song, status: 'done' }} onBack={() => {}} />)
  expect(screen.getByRole('checkbox', { name: 'Joué aujourd’hui' })).toHaveProperty('checked', true)
  fireEvent.keyDown(window, { key: 'j' })
  expect(screen.getByRole('checkbox', { name: 'Joué aujourd’hui' })).toHaveProperty('checked', false)
})

test('état du morceau : choisir Terminé met à jour la pastille, enregistre et affiche « Joué »', async () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0 }
  render(<SongView song={song} onBack={() => {}} />)
  expect(screen.getByRole('button', { name: 'État : À travailler' })).toBeTruthy()
  expect(screen.queryByRole('checkbox', { name: 'Joué aujourd’hui' })).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: 'Terminé', hidden: true }))
  expect(await screen.findByRole('button', { name: 'État : Terminé' })).toBeTruthy()
  expect(screen.getByRole('checkbox', { name: 'Joué aujourd’hui' })).toHaveProperty('checked', false)
  await waitFor(() => expect(song.status).toBe('done'))
  expect(song.statusAt).toBeTypeOf('number')
})

test('état du morceau : en cas d’échec, l’état d’avant revient et l’erreur s’affiche', async () => {
  const song: Song = { id: 'B', artist: '', name: 'B', files: [], importedAt: 0, status: 'learning' }
  vi.mocked(updateSong).mockRejectedValueOnce(new Error())
  render(<SongView song={song} onBack={() => {}} />)
  fireEvent.click(screen.getByRole('radio', { name: 'Terminé', hidden: true }))
  expect(await screen.findByText('L’état du morceau n’a pas pu être enregistré.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'État : En cours' })).toBeTruthy()
  expect(song.status).toBe('learning')
})
