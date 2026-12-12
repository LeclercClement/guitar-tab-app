import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { loadSongs } from './storage.ts'
import type { Song } from './library.ts'

// jsdom n'a ni IndexedDB ni OPFS : la bibliothèque est simulée, les fichiers sont absents.
vi.mock('./storage.ts', () => ({
  loadSongs: vi.fn(async () => []),
  readSongFile: vi.fn(() => Promise.reject(new Error('absent'))),
}))

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
})

const song: Song = {
  id: 'Eagles/Hotel California',
  artist: 'Eagles',
  name: 'Hotel California',
  files: [{ name: 'Hotel California.pdf', size: 1, lastModified: 1, type: '' }],
  importedAt: 0,
}

test('affiche l’accueil quand la bibliothèque est vide', async () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Morceaux' })).toBeTruthy()
  expect(await screen.findByRole('heading', { name: 'Aucun morceau pour l’instant' })).toBeTruthy()
})

test('une adresse vers un morceau inconnu revient à la liste avec un message', async () => {
  history.replaceState(null, '', '#morceau=Inconnu')
  render(<App />)
  expect((await screen.findByText('Ce morceau n’est plus dans la bibliothèque.')).closest('[role="alert"]')).toBeTruthy()
  expect(location.hash).toBe('')
})

test('ouvrir un morceau puis « Morceaux » revient à la liste, focus sur la ligne', async () => {
  vi.mocked(loadSongs).mockResolvedValueOnce([song])
  const back = vi.spyOn(history, 'back').mockImplementation(() => {
    history.replaceState(null, '', '/')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /Hotel California/ }))
  expect(location.hash).toBe('#morceau=Eagles%2FHotel%20California')
  fireEvent.click(screen.getByRole('button', { name: 'Morceaux' }))
  expect(back).toHaveBeenCalledOnce()
  expect(location.hash).toBe('')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: /Hotel California/ }))
  // L'input d'import est recréé au retour : il doit rester un sélecteur de dossier
  expect(document.querySelector('input[type="file"]')?.hasAttribute('webkitdirectory')).toBe(true)
  back.mockRestore()
})

test('arrivée directe sur un morceau : « Morceaux » remplace l’adresse sans quitter l’appli', async () => {
  vi.mocked(loadSongs).mockResolvedValueOnce([song])
  localStorage.setItem('selectedSong', song.id)
  history.replaceState(null, '', '#morceau=Eagles%2FHotel%20California')
  const back = vi.spyOn(history, 'back')
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Morceaux' }))
  expect(back).not.toHaveBeenCalled()
  expect(location.hash).toBe('')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: /Hotel California/ }))
  back.mockRestore()
  localStorage.clear()
})
