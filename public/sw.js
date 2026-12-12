// Service worker écrit à la main : met l'appli en cache pour l'ouvrir sans réseau.
// La liste des fichiers et la version sont écrites au build par vite.config.ts.
const { version, files } = self.__PRECACHE__ ?? { version: 'dev', files: [] }
const cacheName = `guitar-tab-app-${version}`

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== cacheName).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// La page demande l'activation quand Clément appuie sur « Mettre à jour ».
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const cached = request.mode === 'navigate' ? caches.match('index.html') : caches.match(request, { ignoreSearch: true, ignoreVary: true })
  event.respondWith(cached.then((response) => response ?? fetch(request)))
})
