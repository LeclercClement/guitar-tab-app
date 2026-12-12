import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'

// jsdom n'a ni IndexedDB ni OPFS : le chargement échoue et l'appli affiche la bibliothèque vide.
test('affiche l’accueil quand la bibliothèque est vide', async () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: 'Morceaux' })).toBeTruthy()
  expect(await screen.findByRole('heading', { name: 'Aucun morceau pour l’instant' })).toBeTruthy()
})
