// The service worker. offline.ts fills in the two placeholders at build time.
//
// It never touches drafts or photos: those live in IndexedDB, and updates leave them alone.
const PREFIX = 'carousel-studio-app-'
const CACHE = PREFIX + '__VERSION__'
const FILES = '__FILES__'

// All or nothing. If the connection drops halfway, the version already installed keeps running.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))),
  )
})

// Only this app's caches: other sites on the same github.io address share the storage.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith(PREFIX) && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      ),
  )
})

// A new version waits until the app is closed, or until someone taps Update.
self.addEventListener('message', (event) => {
  if (event.data === 'update') void self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const wanted = request.mode === 'navigate' ? 'index.html' : request
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(wanted))
      .then((saved) => saved ?? fetch(request)),
  )
})
