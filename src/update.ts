// Mode hors ligne : enregistre le service worker et signale une nouvelle version en attente.
// Elle ne s'active que sur demande (`apply`) : on ne recharge jamais l'appli sans un appui de Clément.

export function watchUpdate(registration: ServiceWorkerRegistration, onReady: (apply: () => void) => void) {
  const ready = (worker: ServiceWorker) =>
    onReady(() => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload())
      worker.postMessage('skipWaiting')
    })
  if (registration.waiting && navigator.serviceWorker.controller) return ready(registration.waiting)
  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    // Sans contrôleur, c'est la première installation : rien à signaler.
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) ready(worker)
    })
  })
}

export function registerServiceWorker(onReady: (apply: () => void) => void) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const base = import.meta.env.BASE_URL
  navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base })
    .then((registration) => watchUpdate(registration, onReady))
    .catch(() => {}) // échec : l'appli marche en ligne comme avant
}
