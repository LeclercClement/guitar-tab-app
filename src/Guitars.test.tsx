import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import GuitarsView from './Guitars.tsx'
import { writeGuitar } from './storage.ts'
import { today, type Guitar } from './guitars.ts'

// jsdom n'a pas d'IndexedDB : l'écriture est simulée.
vi.mock('./storage.ts', () => ({ writeGuitar: vi.fn(async () => {}), deleteGuitar: vi.fn(async () => {}) }))

// jsdom n'a pas showModal : la boîte est simplement ouverte et fermée.
const { showModal, close } = HTMLDialogElement.prototype
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
})

afterEach(() => {
  Object.assign(HTMLDialogElement.prototype, { showModal, close })
  cleanup()
  vi.mocked(writeGuitar).mockClear()
})

const props = { guitarId: null, onBack: () => {}, onOpen: () => {}, onChanged: async () => {} }

test('ajouter une guitare', async () => {
  render(<GuitarsView {...props} guitars={[]} />)
  fireEvent.click(screen.getAllByRole('button', { name: 'Ajouter une guitare' })[0])
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: ' Strat ' } })
  fireEvent.click(screen.getByLabelText('Électrique'))
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  await waitFor(() => expect(writeGuitar).toHaveBeenCalled())
  expect(vi.mocked(writeGuitar).mock.calls[0][0]).toMatchObject({ name: 'Strat', kind: 'electric', changes: [] })
})

test('« Cordes changées » reprend le jeu en place, le date d’aujourd’hui et note le jeu retiré', async () => {
  const strat: Guitar = { id: 'g', name: 'Strat', changes: [{ id: 'c', date: '2026-01-01', brand: 'Ernie Ball', set: 'Regular Slinky', gauge: '10-46' }] }
  render(<GuitarsView {...props} guitars={[strat]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Cordes changées : Strat' }))
  expect((screen.getByLabelText('Marque') as HTMLInputElement).value).toBe('Ernie Ball')
  expect((screen.getByLabelText('Tirant') as HTMLInputElement).value).toBe('10-46')
  expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe(today())
  fireEvent.click(screen.getByRole('group', { name: /Note du jeu retiré/ }).querySelectorAll('input')[3])
  fireEvent.click(screen.getByRole('button', { name: 'Ajouter' }))
  await waitFor(() => expect(writeGuitar).toHaveBeenCalled())
  const saved = vi.mocked(writeGuitar).mock.calls[0][0]
  expect(saved.changes).toHaveLength(2)
  expect(saved.changes[0]).toMatchObject({ id: 'c', rating: 4 })
  expect(saved.changes[1]).toMatchObject({ date: today(), brand: 'Ernie Ball', set: 'Regular Slinky', gauge: '10-46' })
})

test('une date future est refusée', async () => {
  const strat: Guitar = { id: 'g', name: 'Strat', changes: [] }
  render(<GuitarsView {...props} guitars={[strat]} />)
  fireEvent.click(screen.getByRole('button', { name: 'Cordes changées : Strat' }))
  fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2999-01-01' } })
  fireEvent.change(screen.getByLabelText('Marque'), { target: { value: 'Elixir' } })
  fireEvent.submit(screen.getByLabelText('Date').closest('form')!)
  expect(await screen.findByText('La date ne peut pas être dans le futur.')).toBeTruthy()
  expect(writeGuitar).not.toHaveBeenCalled()
})
