import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchUpdate } from './update.ts'

function fakeWorker(state = 'installing') {
  const target = new EventTarget() as EventTarget & { state: string; postMessage: ReturnType<typeof vi.fn> }
  return Object.assign(target, { state, postMessage: vi.fn() })
}

function setup(controller: object | null, waiting: object | null = null) {
  const sw = Object.assign(new EventTarget(), { controller })
  vi.stubGlobal('navigator', { serviceWorker: sw })
  const registration = Object.assign(new EventTarget(), { waiting, installing: null as unknown })
  return registration as unknown as ServiceWorkerRegistration
}

const installing = (registration: ServiceWorkerRegistration, worker: object) =>
  Object.assign(registration, { installing: worker })

afterEach(() => vi.unstubAllGlobals())

describe('watchUpdate', () => {
  it('signale une version déjà en attente et l’active sur demande', () => {
    const waiting = fakeWorker('installed')
    const onReady = vi.fn()
    watchUpdate(setup({}, waiting), onReady)
    expect(onReady).toHaveBeenCalledOnce()
    onReady.mock.calls[0][0]()
    expect(waiting.postMessage).toHaveBeenCalledWith('skipWaiting')
  })

  it('signale une mise à jour installée pendant la visite', () => {
    const registration = setup({})
    const onReady = vi.fn()
    watchUpdate(registration, onReady)
    const worker = fakeWorker()
    installing(registration, worker)
    registration.dispatchEvent(new Event('updatefound'))
    worker.state = 'installed'
    worker.dispatchEvent(new Event('statechange'))
    expect(onReady).toHaveBeenCalledOnce()
  })

  it('ne dit rien à la première installation', () => {
    const registration = setup(null)
    const onReady = vi.fn()
    watchUpdate(registration, onReady)
    const worker = fakeWorker()
    installing(registration, worker)
    registration.dispatchEvent(new Event('updatefound'))
    worker.state = 'installed'
    worker.dispatchEvent(new Event('statechange'))
    expect(onReady).not.toHaveBeenCalled()
  })
})
