import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import { loadSongs, removeSong, saveSong, setAgain, setPlayed, updateSong } from './storage.ts'
import type { Song } from './library.ts'

// jsdom n'a ni IndexedDB ni OPFS : la bibliothèque est simulée, les fichiers sont absents.
vi.mock('./storage.ts', () => ({
  loadSongs: vi.fn(async () => []),
  readSongFile: vi.fn(() => Promise.reject(new Error('absent'))),
  removeSong: vi.fn(async () => {}),
  copyFile: vi.fn(async () => {}),
  saveSong: vi.fn(async () => {}),
  updateSong: vi.fn(async () => {}),
  setPlayed: vi.fn(async () => ({ playedAt: Date.now(), box: 1 })),
  setAgain: vi.fn(async () => ({ playedAt: Date.now(), box: 0 })),
  unsavedIds: () => JSON.parse(localStorage.getItem('unsavedSongs') ?? '[]'),
  unsavedCount: () => JSON.parse(localStorage.getItem('unsavedSongs') ?? '[]').length,
  clearUnsaved: () => localStorage.removeItem('unsavedSongs'),
  loadGuitars: vi.fn(async () => []),
  saveGuitar: vi.fn(async () => {}),
  writeGuitar: vi.fn(async () => {}),
  deleteGuitar: vi.fn(async () => {}),
  unsavedGuitarIds: () => JSON.parse(localStorage.getItem('unsavedGuitars') ?? '[]'),
  watchLocalChanges: () => {},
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

test('la pastille ouvre le choix d’état : rien ne change avant le choix, puis l’état choisi est enregistré', async () => {
  vi.mocked(loadSongs).mockResolvedValueOnce([{ ...song }])
  render(<App />)
  const pill = await screen.findByRole('button', { name: 'État : À travailler' })
  fireEvent.click(pill)
  expect(updateSong).not.toHaveBeenCalled()
  fireEvent.click(within(document.getElementById(pill.getAttribute('popovertarget')!)!).getByRole('radio', { name: 'Plus tard', hidden: true }))
  expect(screen.getByRole('button', { name: 'État : Plus tard' })).toBeTruthy()
  expect(updateSong).toHaveBeenCalledOnce()
  expect(vi.mocked(updateSong).mock.calls[0][1](song)).toMatchObject({ status: 'later', statusAt: expect.any(Number) })
  expect(await screen.findByText('Hotel California : Plus tard.')).toBeTruthy()
})

test('recherche et filtre d’état, puis « Tout afficher »', async () => {
  vi.mocked(loadSongs).mockResolvedValueOnce([song, { ...song, id: 'Beyoncé/Halo', artist: 'Beyoncé', name: 'Halo', status: 'done' }])
  render(<App />)
  fireEvent.change(await screen.findByRole('searchbox', { name: 'Rechercher un artiste ou un morceau' }), { target: { value: 'beyonce' } })
  expect(screen.queryByRole('button', { name: /Hotel California/ })).toBeNull()
  expect(screen.getByText(/1 morceau sur 2/)).toBeTruthy()
  fireEvent.click(screen.getByRole('radio', { name: 'En cours' }))
  expect(screen.getByRole('heading', { name: 'Aucun morceau ne correspond' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Tout afficher' }))
  expect(screen.getByRole('button', { name: /Hotel California/ })).toBeTruthy()
  expect(screen.getAllByRole('button', { name: /Halo/ }).length).toBeGreaterThan(0)
})

test('import : les réglages sauvegardés sont restaurés pour un morceau ajouté', async () => {
  vi.mocked(saveSong).mockClear()
  render(<App />)
  await screen.findByRole('heading', { name: 'Aucun morceau pour l’instant' })
  const backup = new File([JSON.stringify({ app: 'GuitarTabApp', version: 1, songs: { [song.id]: { status: 'done', tab: 'absent.pdf' } } })], 'GuitarTabApp - sauvegarde.json')
  Object.defineProperty(backup, 'webkitRelativePath', { value: 'Guitare/GuitarTabApp - sauvegarde.json' })
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [goneFile(), backup] } })
  expect(await screen.findByText('1 morceau ajouté. Réglages restaurés pour 1 morceau.')).toBeTruthy()
  expect(vi.mocked(saveSong).mock.calls[0][0]).toMatchObject({ status: 'done', tab: undefined })
})

test('import : un morceau déjà présent garde ses réglages si la sauvegarde est plus ancienne que la dernière synchro', async () => {
  vi.mocked(saveSong).mockClear()
  localStorage.setItem('settingsSyncedAt', String(Date.now() + 60_000))
  vi.mocked(loadSongs).mockResolvedValueOnce([{ ...song, status: 'learning' }])
  render(<App />)
  await screen.findByRole('button', { name: /Hotel California/ })
  const backup = new File([JSON.stringify({ app: 'GuitarTabApp', version: 1, songs: { [song.id]: { status: 'done' } } })], 'GuitarTabApp - sauvegarde.json')
  Object.defineProperty(backup, 'webkitRelativePath', { value: 'Guitare/GuitarTabApp - sauvegarde.json' })
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [goneFile(), backup] } })
  await waitFor(() => expect(saveSong).toHaveBeenCalled())
  expect(vi.mocked(saveSong).mock.calls[0][0]).toMatchObject({ status: 'learning' })
  expect(await screen.findByText(/mis à jour/)).toBeTruthy()
  expect(screen.queryByText(/Réglages restaurés/)).toBeNull()
  localStorage.removeItem('settingsSyncedAt')
})

test('import : une sauvegarde plus récente s’applique à un morceau déjà présent', async () => {
  vi.mocked(saveSong).mockClear()
  vi.mocked(loadSongs).mockResolvedValueOnce([{ ...song, status: 'learning' }])
  render(<App />)
  await screen.findByRole('button', { name: /Hotel California/ })
  const backup = new File([JSON.stringify({ app: 'GuitarTabApp', version: 1, songs: { [song.id]: { status: 'later' } } })], 'GuitarTabApp - sauvegarde.json')
  Object.defineProperty(backup, 'webkitRelativePath', { value: 'Guitare/GuitarTabApp - sauvegarde.json' })
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files: [goneFile(), backup] } })
  expect(await screen.findByText(/Réglages restaurés pour 1 morceau/)).toBeTruthy()
  expect(vi.mocked(saveSong).mock.calls.at(-1)![0]).toMatchObject({ status: 'later' })
  expect(localStorage.getItem('settingsSyncedAt')).toBe(String(backup.lastModified)) // heure du fichier, pas de l'appareil
  localStorage.removeItem('settingsSyncedAt')
})

test('« Sauvegarder les réglages… » télécharge le fichier et remet le compteur à zéro', async () => {
  localStorage.setItem('unsavedSongs', JSON.stringify(['a', 'b', 'c', 'd', 'e']))
  vi.mocked(loadSongs).mockResolvedValueOnce([song])
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  render(<App />)
  expect(await screen.findByText('5 morceaux ont des réglages non sauvegardés.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Sauvegarder les réglages…', hidden: true }))
  expect(click).toHaveBeenCalledOnce()
  expect(await screen.findByText(/Réglages sauvegardés\./)).toBeTruthy()
  expect(screen.queryByText(/non sauvegardés/)).toBeNull()
  expect(localStorage.getItem('unsavedSongs')).toBeNull()
  click.mockRestore()
})

// Aperçu : gestes souris et tactiles, avec de faux minuteurs.
test('aperçu : il se ferme quand on ouvre le morceau, et le clic d’un appui long est ignoré', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const videoSong = { ...song, files: [{ name: 'Hotel California.mp4', size: 1, lastModified: 1, type: '' }] }
  vi.mocked(loadSongs).mockResolvedValue([videoSong])
  const back = vi.spyOn(history, 'back').mockImplementation(() => {
    history.replaceState(null, '', '/')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  render(<App />)
  const card = () => screen.getByRole('button', { name: /Hotel California/ })
  const goBack = () => fireEvent.click(screen.getByRole('button', { name: 'Morceaux' }))
  const longPress = () => {
    fireEvent.pointerDown(card(), { pointerType: 'touch' })
    act(() => vi.advanceTimersByTime(600))
  }
  await screen.findByRole('button', { name: /Hotel California/ })

  // Survol souris puis clic avant 1 s : rien ne s'ouvre plus tard.
  fireEvent.pointerMove(card(), { pointerType: 'mouse', clientX: 10, clientY: 10 })
  fireEvent.click(card())
  expect(location.hash).toContain('morceau=')
  act(() => vi.advanceTimersByTime(2500))
  goBack()
  expect(document.querySelector('.preview')).toBeNull()

  // Appui long : le clic du relâchement n'ouvre pas le morceau.
  longPress()
  expect(document.querySelector('.preview')).not.toBeNull()
  fireEvent.pointerUp(card(), { pointerType: 'touch' })
  fireEvent.click(card())
  expect(location.hash).toBe('')
  expect(document.querySelector('.preview')).not.toBeNull()

  // Toucher ensuite la carte soulevée ouvre le morceau ; au retour, plus d'aperçu.
  fireEvent.click(card())
  expect(location.hash).toContain('morceau=')
  goBack()
  expect(document.querySelector('.preview')).toBeNull()

  back.mockRestore()
  vi.mocked(loadSongs).mockResolvedValue([])
  vi.useRealTimers()
})

test('À réviser : ordre de reprise, la case et À revoir déplacent la ligne aussitôt, ouvrir ne change pas playedAt', async () => {
  vi.mocked(updateSong).mockClear()
  vi.mocked(setPlayed).mockClear()
  const done = (name: string, playedAt?: number): Song => ({ ...song, id: `A/${name}`, artist: 'A', name, status: 'done', playedAt })
  const recent = Date.now() - 86_400_000 // hier, boîte 1 : pas encore à reprendre
  vi.mocked(loadSongs).mockResolvedValueOnce([done('Un', 1), done('Deux'), done('Trois', 2), done('Récent', recent), { ...song, id: 'A/Cinq', artist: 'A', name: 'Cinq', status: 'learning' }])
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Morceaux' })).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'À réviser' })).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: /À réviser/ }))
  const view = screen.getByRole('region', { name: 'À réviser' })
  const names = () => [...view.querySelectorAll('.replay-name')].map((e) => e.textContent)
  expect(names()).toEqual(['Deux', 'Un', 'Trois'])
  expect(screen.getByText('3 morceaux terminés à reprendre, le plus urgent d’abord.')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: /^Un/ }))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Un · A')
  fireEvent.click(screen.getByRole('button', { name: 'Morceaux' }))
  await screen.findByRole('region', { name: 'À réviser' })
  for (const [, patch] of vi.mocked(updateSong).mock.calls) expect(patch(song)).not.toHaveProperty('playedAt')
  expect(setPlayed).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('checkbox', { name: 'Joué : Deux' }))
  expect(setPlayed).toHaveBeenCalledWith(expect.objectContaining({ name: 'Deux' }), true)
  const view2 = screen.getByRole('region', { name: 'À réviser' })
  expect([...view2.querySelectorAll('.replay-name')].map((e) => e.textContent)).toEqual(['Un', 'Trois', 'Deux'])
  expect(within(screen.getByRole('list', { name: 'Rejoués aujourd’hui' })).getByText('Deux')).toBeTruthy()
  expect(await screen.findByText('Deux : joué, revient dans 1 semaine.')).toBeTruthy()

  fireEvent.click(screen.getByRole('checkbox', { name: 'Joué : Un' }))
  await screen.findByText('Un : joué, revient dans 1 semaine.')
  fireEvent.click(screen.getByRole('button', { name: 'À revoir : Deux' }))
  expect(setAgain).toHaveBeenCalledWith(expect.objectContaining({ name: 'Deux' }), true)
  expect(screen.getByRole('button', { name: 'À revoir : Deux' }).getAttribute('aria-pressed')).toBe('true')
  expect(await screen.findByText('Deux : à revoir, revient dans 3 jours.')).toBeTruthy()
  // À revoir revient plus tôt : passe avant Un parmi les rejoués.
  expect([...within(screen.getByRole('list', { name: 'Rejoués aujourd’hui' })).getAllByRole('listitem')].map((li) => li.querySelector('.replay-name')!.textContent)).toEqual(['Deux', 'Un'])
})

test('À réviser : rien à reprendre', async () => {
  vi.mocked(loadSongs).mockResolvedValueOnce([{ ...song, status: 'done', playedAt: Date.now() - 86_400_000 }])
  render(<App />)
  await screen.findByText('Hotel California')
  fireEvent.click(screen.getByRole('radio', { name: /À réviser/ }))
  expect(screen.getByText('Rien à reprendre pour l’instant : les morceaux terminés reviennent ici à leur échéance.')).toBeTruthy()
  expect(screen.queryByText('Aucun morceau ne correspond')).toBeNull()
})

test('« Mes guitares » ouvre la page, « Morceaux » revient à la bibliothèque', async () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Mes guitares' }))
  expect(location.hash).toBe('#guitares')
  expect(await screen.findByRole('heading', { name: 'Aucune guitare pour l’instant' })).toBeTruthy()
  const back = vi.spyOn(history, 'back').mockImplementation(() => {
    history.replaceState(null, '', '/')
    dispatchEvent(new PopStateEvent('popstate'))
  })
  fireEvent.click(screen.getByRole('button', { name: 'Morceaux' }))
  expect(back).toHaveBeenCalled()
  expect(screen.getByRole('heading', { name: 'Morceaux' })).toBeTruthy()
  back.mockRestore()
})

test('Ma pratique : chiffres de la bibliothèque, un état touché ouvre la liste filtrée', async () => {
  vi.mocked(loadSongs).mockResolvedValueOnce([
    { ...song, status: 'done', practice: { '2020-01-01': 90 } },
    { ...song, id: 'Eagles/Desperado', name: 'Desperado', status: 'learning', settings: { 'Desperado.mp4': { speed: 70 } } },
  ])
  render(<App />)
  fireEvent.click((await screen.findAllByRole('button', { name: 'Ma pratique' }))[0])
  expect(location.hash).toBe('#pratique')
  expect(screen.getByRole('img', { name: '50 % des morceaux terminés, 1 sur 2' })).toBeTruthy()
  expect(screen.getByText('Vitesse de travail : 70 %')).toBeTruthy()
  expect(screen.getByText('Artiste préféré').nextSibling?.textContent).toContain('Eagles')
  fireEvent.click(screen.getByRole('button', { name: 'En cours : 1, voir dans la bibliothèque' }))
  expect(await screen.findByRole('heading', { name: 'Morceaux' })).toBeTruthy()
  expect(screen.queryByText('Hotel California')).toBeNull()
  expect(screen.getByText('Desperado')).toBeTruthy()
})
