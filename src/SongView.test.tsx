import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import SongView from './SongView.tsx'
import type { Song } from './library.ts'

afterEach(cleanup)

const file = (name: string) => ({ name, size: 1, lastModified: 1, type: '' })

// jsdom n'a pas d'OPFS : la lecture de la tablature échoue, comme un fichier absent.
test('lien YouTube et deux tablatures : sélecteur, séparateur, fichier absent signalé', async () => {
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
  expect(screen.getByRole('link', { name: 'Ouvrir dans YouTube' }).getAttribute('href')).toBe('https://youtu.be/abc')
  expect(screen.getByRole('separator').getAttribute('aria-valuenow')).toBe('50')
  expect((await screen.findByRole('alert')).textContent).toMatch('Fichier introuvable')
})

test('morceau vide', () => {
  const song: Song = { id: 'A', artist: '', name: 'A', files: [], importedAt: 0 }
  render(<SongView song={song} onBack={() => {}} />)
  expect(screen.getByText('Ce morceau ne contient ni tablature ni vidéo.')).toBeTruthy()
  expect(screen.queryByRole('separator')).toBeNull()
})
