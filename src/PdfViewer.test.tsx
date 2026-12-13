import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

const destroy = vi.fn()
let open: () => Promise<unknown>
vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  GlobalWorkerOptions: {},
  getDocument: () => ({ promise: open(), destroy, destroyed: false }),
}))
const { default: PdfViewer } = await import('./PdfViewer.tsx')

afterEach(cleanup)

const page = { getViewport: () => ({ width: 100, height: 150 }), render: vi.fn() }

test('affiche le nombre de pages, zoome au clavier, libère le document', async () => {
  open = async () => ({ numPages: 2, getPage: async () => page })
  const { unmount } = render(<PdfViewer url="blob:x" pageKeys />)
  expect(await screen.findByText('1 / 2')).toBeTruthy()
  expect(screen.getAllByRole('img', { name: /Page \d sur 2/ })).toHaveLength(2)
  fireEvent.keyDown(window, { key: '+', metaKey: true })
  expect(screen.getByRole('button', { name: 'Ajuster à la largeur' }).textContent).toBe('125 %')
  expect(screen.getByText('Zoom 125 %.')).toBeTruthy()
  unmount()
  expect(destroy).toHaveBeenCalled()
})

test('PDF protégé', async () => {
  open = () => Promise.reject(Object.assign(new Error(), { name: 'PasswordException' }))
  render(<PdfViewer url="blob:x" pageKeys={false} />)
  expect(await screen.findByText('PDF protégé par un mot de passe')).toBeTruthy()
  expect(screen.queryByRole('toolbar')).toBeNull()
})

test('marque-page « Arrêté ici » : touche I, enregistré avec le zoom, puis retiré', async () => {
  open = async () => ({ numPages: 2, getPage: async () => page })
  const onSettingsChange = vi.fn()
  render(<PdfViewer url="blob:x" pageKeys settings={{ zoom: 1.5 }} onSettingsChange={onSettingsChange} />)
  await screen.findByText('1 / 2')
  fireEvent.keyDown(window, { key: 'i' })
  expect(screen.getByRole('img', { name: /Arrêté ici, page \d/ })).toBeTruthy()
  expect(onSettingsChange).toHaveBeenLastCalledWith({ zoom: 1.5, stop: { page: expect.any(Number), at: expect.any(Number) }, follow: undefined })
  fireEvent.click(screen.getByRole('button', { name: 'Marque-page Arrêté ici' }))
  expect(screen.getByText('Touchez l’endroit où vous vous êtes arrêté.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Retirer' }))
  expect(screen.queryByRole('img', { name: /Arrêté ici/ })).toBeNull()
  expect(onSettingsChange).toHaveBeenLastCalledWith({ zoom: 1.5, stop: undefined, follow: undefined })
})

test('repères liés : drapeau → vidéo, placement au toucher, Échap annule sans quitter le morceau', async () => {
  open = async () => ({ numPages: 2, getPage: async () => page })
  const link = {
    file: 'tab.pdf',
    markers: [{ time: 5, name: 'Intro', tabs: { 'tab.pdf': { page: 1, at: 0.5 } } }, { time: 9 }],
    current: 0,
    placing: 1,
    onPlace: vi.fn(),
    onCancel: vi.fn(),
    onMarkerClick: vi.fn(),
  }
  const controlRef = { current: null as null | { show(i: number, auto?: boolean): void } }
  const { container, rerender } = render(<PdfViewer url="blob:x" pageKeys={false} link={link} controlRef={controlRef} />)
  await screen.findByText('1 / 2')
  expect(screen.getByText('Touchez la tablature à l’endroit du repère 2 « 0:09 ».')).toBeTruthy()
  fireEvent.click(container.querySelectorAll('.pdf-page')[0])
  expect(link.onPlace).toHaveBeenCalledWith(1, { page: 0, at: expect.any(Number), x: expect.any(Number) })
  const back = vi.fn()
  window.addEventListener('keydown', back)
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(link.onCancel).toHaveBeenCalled()
  expect(back).not.toHaveBeenCalled()
  window.removeEventListener('keydown', back)

  rerender(<PdfViewer url="blob:x" pageKeys={false} link={{ ...link, placing: undefined }} controlRef={controlRef} />)
  const flag = screen.getByRole('button', { name: 'Repère 1, Intro, page 2' })
  expect(flag.getAttribute('aria-current')).toBe('true')
  fireEvent.click(flag)
  expect(link.onMarkerClick).toHaveBeenCalledWith(0)
  expect(controlRef.current).not.toBeNull()
  expect(screen.getByRole('button', { name: 'Suivre la vidéo' }).getAttribute('aria-pressed')).toBe('true')
})
