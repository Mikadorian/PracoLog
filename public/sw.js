/* PracoLog service worker: precaches the whole app so it works fully offline. */
const PREFIX = 'pracolog-'
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const res = await fetch('./precache.json', { cache: 'no-store' })
    const { version, files } = await res.json()
    const cache = await caches.open(PREFIX + version)
    await cache.addAll(files.map((f) => new Request(f, { cache: 'reload' })))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const res = await fetch('./precache.json', { cache: 'no-store' }).catch(() => null)
    const current = res ? PREFIX + (await res.json()).version : null
    if (current) {
      for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== current) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return
  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true, ignoreVary: true })
    if (cached) return cached
    if (req.mode === 'navigate') {
      const shell = await caches.match('./', { ignoreVary: true })
      try { return await fetch(req) } catch (e) { if (shell) return shell; throw e }
    }
    return fetch(req)
  })())
})
