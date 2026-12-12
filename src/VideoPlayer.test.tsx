import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import VideoPlayer from './VideoPlayer.tsx'

afterEach(cleanup)

const press = (key: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(window, { key, ...init })

// jsdom ne lit pas de vidéo : durée, position, lecture et pause sont simulées.
test('barre de transport : chargement, lecture au clavier, boucle A-B', () => {
  const { container } = render(<VideoPlayer src="video.mp4" onError={() => {}} />)
  const video = container.querySelector('video')!
  expect(screen.getByRole('button', { name: 'Lecture' })).toHaveProperty('disabled', true)
  expect(within(container.querySelector('.position')!).getAllByText('–:––')).toHaveLength(2)

  let paused = true
  Object.defineProperties(video, {
    duration: { value: 245 },
    currentTime: { value: 83, writable: true },
    paused: { get: () => paused },
  })
  video.play = vi.fn(async () => {
    paused = false
    fireEvent.play(video)
  })
  video.pause = vi.fn(() => {
    paused = true
    fireEvent.pause(video)
  })
  fireEvent.loadedMetadata(video)
  fireEvent.timeUpdate(video)
  expect(screen.getByRole('slider', { name: 'Position' }).getAttribute('aria-valuetext')).toBe(
    '1 minute 23 sur 4 minutes 5',
  )
  expect(screen.getByText('4:05')).toBeTruthy()

  // Espace lance la lecture, même quand un bouton de la barre a le focus.
  const a = screen.getByRole('button', { name: 'Poser le début de boucle (A)' })
  a.focus()
  fireEvent.keyDown(a, { key: ' ' })
  expect(video.play).toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Pause' }).title).toBe('Pause (Espace)')

  press('a')
  expect(screen.getByText('Début de boucle à 1 minute 23.')).toBeTruthy()
  video.currentTime = 91
  press('B', { shiftKey: true })
  expect(screen.getByText('Fin de boucle à 1 minute 31. Boucle activée.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Boucle' }).getAttribute('aria-pressed')).toBe('true')

  // Arrivée sur B : retour à A.
  fireEvent.timeUpdate(video)
  expect(video.currentTime).toBe(83)

  // ⌘ ou ⌃ : laissés à Safari.
  press('l', { metaKey: true })
  expect(screen.getByRole('button', { name: 'Boucle' }).getAttribute('aria-pressed')).toBe('true')
  press('l')
  expect(screen.getByText('Boucle désactivée.')).toBeTruthy()

  press('-')
  expect(video.playbackRate).toBe(0.95)
  expect((screen.getByRole('combobox', { name: 'Vitesse' }) as HTMLSelectElement).value).toBe('95')

  press('ArrowLeft', { shiftKey: true })
  expect(video.currentTime).toBe(82)
})

// Pas de Web Audio dans jsdom : contexte et SoundTouch simulés.
const pitch = { value: 0 }
const { register } = vi.hoisted(() => ({ register: vi.fn(async () => {}) }))
vi.mock('@soundtouchjs/audio-worklet', () => ({
  SoundTouchNode: class {
    static register = register
    pitchSemitones = pitch
    connect = (next: unknown) => next
  },
}))

test('hauteur : bouton, bulle et raccourcis', async () => {
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      destination = {}
      resume = async () => {}
      close = async () => {}
      createMediaElementSource = () => ({ connect: (next: unknown) => next })
    },
  )
  const { container } = render(<VideoPlayer src="video.mp4" onError={() => {}} />)
  const video = container.querySelector('video')!
  Object.defineProperty(video, 'duration', { value: 245 })
  fireEvent.loadedMetadata(video)

  const button = screen.getByRole('button', { name: 'Hauteur, 0 demi-ton' })
  fireEvent.click(button)
  expect(screen.getByText("Son d'origine")).toBeTruthy()

  press('ArrowUp', { shiftKey: true })
  press('ArrowUp', { shiftKey: true })
  expect(screen.getByRole('button', { name: 'Hauteur, plus 2 demi-tons' }).textContent).toBe('+2')
  expect(screen.getByText('Comme un capo en case 2, ou pour jouer en accordage standard une vidéo accordée 2 demi-tons plus bas')).toBeTruthy()
  press('ArrowUp', { shiftKey: true, altKey: true })
  expect(screen.getByText('Hauteur plus 2 demi-tons, plus 5 cents.')).toBeTruthy()
  await vi.waitFor(() => expect(pitch.value).toBe(2.05))

  press('h')
  expect(screen.getByRole('button', { name: 'Hauteur, 0 demi-ton' })).toBeTruthy()
  expect(screen.getByText("Hauteur d'origine.")).toBeTruthy()
  await vi.waitFor(() => expect(pitch.value).toBe(0))
  vi.unstubAllGlobals()
})

test('hauteur : échec du changement de hauteur', async () => {
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running'
      destination = {}
      resume = async () => {}
      close = async () => {}
      createMediaElementSource = () => ({ connect: (next: unknown) => next })
    },
  )
  register.mockRejectedValueOnce(new Error('pas de worklet'))
  pitch.value = 0
  const { container } = render(<VideoPlayer src="video.mp4" onError={() => {}} />)
  const video = container.querySelector('video')!
  Object.defineProperty(video, 'duration', { value: 245 })
  fireEvent.loadedMetadata(video)

  press('ArrowUp', { shiftKey: true })
  await screen.findAllByText('Changement de hauteur indisponible sur cet appareil.')
  const button = screen.getByRole('button', { name: 'Hauteur, 0 demi-ton' }) as HTMLButtonElement
  expect(button.disabled).toBe(true)
  press('ArrowUp', { shiftKey: true })
  expect(screen.getByRole('button', { name: 'Hauteur, 0 demi-ton' })).toBe(button)
  expect(pitch.value).toBe(0)
  vi.unstubAllGlobals()
})
