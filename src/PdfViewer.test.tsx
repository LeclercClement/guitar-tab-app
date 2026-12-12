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
