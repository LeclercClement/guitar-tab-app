import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { loadSongs, removeSong } from './storage.ts'
import type { Song } from './library.ts'

// jsdom n'a ni IndexedDB ni OPFS : la bibliothèque est simulée, les fichiers sont absents.
vi.mock('./storage.ts', () => ({
  loadSongs: vi.fn(async () => []),
  readSongFile: vi.fn(() => Promise.reject(new Error('absent'))),
  removeSong: vi.fn(async () => {}),
  copyFile: vi.fn(async () => {}),
  saveSong: vi.fn(async () => {}),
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

// jsdom n'a pas showModal : la boîte est simplement ouverte et fermée, comme dans le navigateur.
const { showModal, close } = HTMLDialogElement.prototype
function fakeDialog() {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (value?: string) {
    if (value !== undefined) this.returnValue = value
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
}
afterEach(() => Object.assign(HTMLDialogElement.prototype, { showModal, close }))

const goneFile = () => {
  const file = new File(['x'], 'Hotel California.pdf')
  Object.defineProperty(file, 'webkitRelativePath', { value: 'Guitare/Eagles/Hotel California/Hotel California.pdf' })
  return file
}

test('réimport : Échap après un premier retrait ne retire rien', async () => {
  fakeDialog()
  const a: Song = { ...song, id: 'Eagles/Desperado', name: 'Desperado' }
  const b: Song = { ...song, id: 'Eagles/Take It Easy', name: 'Take It Easy' }
  vi.mocked(loadSongs).mockResolvedValue([a, b, song])
  vi.mocked(removeSong).mockClear()
  render(<App />)
  await screen.findByRole('button', { name: /Desperado/ })
  const input = document.querySelector('input[type="file"]')!
  const dialog = document.querySelector<HTMLDialogElement>('dialog[aria-labelledby="remove-title"]')!
  fireEvent.change(input, { target: { files: [goneFile()] } })
  await waitFor(() => expect(dialog.open).toBe(true))
  dialog.close('remove')
  await waitFor(() => expect(removeSong).toHaveBeenCalledTimes(2))
  await screen.findByText(/retirés/)
  vi.mocked(removeSong).mockClear()
  fireEvent.change(input, { target: { files: [goneFile()] } })
  await waitFor(() => expect(dialog.open).toBe(true))
  dialog.close() // Échap
  await waitFor(() => expect(screen.queryByText('Import en cours…')).toBeNull())
  fireEvent.change(input, { target: { files: [goneFile()] } })
  await waitFor(() => expect(dialog.open).toBe(true))
  dialog.close('keep')
  await screen.findByText(/Aucun changement|mis à jour/)
  expect(removeSong).not.toHaveBeenCalled()
  vi.mocked(loadSongs).mockReset()
})

test('réimport : un morceau disparu est proposé au retrait, puis retiré', async () => {
  fakeDialog()
  const gone: Song = { ...song, id: 'Eagles/Desperado', name: 'Desperado' }
  vi.mocked(loadSongs).mockResolvedValueOnce([gone, song])
  render(<App />)
  await screen.findByRole('button', { name: /Desperado/ })
  const file = new File(['x'], 'Hotel California.pdf')
  Object.defineProperty(file, 'webkitRelativePath', { value: 'Guitare/Eagles/Hotel California/Hotel California.pdf' })
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [file] } })
  expect(await screen.findByText('Eagles — Desperado')).toBeTruthy()
  expect(screen.getByRole('heading', { name: '1 morceau n’est plus dans le dossier Guitare' })).toBeTruthy()
  document.querySelector<HTMLDialogElement>('dialog.confirm[aria-labelledby="remove-title"]')!.close('remove')
  await waitFor(() => expect(removeSong).toHaveBeenCalledWith(gone))
  expect(await screen.findByText(/1 morceau mis à jour, 1 retiré\./)).toBeTruthy()
})
