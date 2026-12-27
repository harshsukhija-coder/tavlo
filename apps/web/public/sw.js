// Same-origin static shell only. Restaurant data stays outside the HTTP cache.
const cacheName = 'tavlo-training-v5'
const legacyScope = new URL(self.registration.scope).pathname === '/'
async function install() {
  // Retire earlier root registrations without caching development bundles.
  if (legacyScope) return self.skipWaiting()
  const cache = await caches.open(cacheName)
  const root = await fetch('/training', { cache: 'reload' })
  if (!root.ok) throw new Error('Shell unavailable')
  const html = await root.clone().text()
  const resources = new Set([
    '/icon.svg',
    '/menu.png',
    '/dishes.png',
    ...Array.from(html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g), (m) => m[1]),
  ])
  await cache.addAll([...resources])
  await cache.put('/training', root)
  await self.skipWaiting()
}
self.addEventListener('install', (event) => event.waitUntil(install()))
self.addEventListener('activate', (event) =>
  event.waitUntil(legacyScope ? self.registration.unregister() : self.clients.claim()),
)
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url)
  if (legacyScope || request.method !== 'GET' || url.origin !== self.location.origin) return
  if (request.mode === 'navigate' && url.pathname.startsWith('/training')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName)
        try {
          const response = await fetch(request)
          if (response.ok && url.pathname === '/training') await cache.put('/training', response.clone())
          return response
        } catch {
          return (await cache.match('/training')) || Response.error()
        }
      })(),
    )
  } else if (
    url.pathname.startsWith('/_next/static/') ||
    url.pathname === '/icon.svg' ||
    url.pathname === '/menu.png' ||
    url.pathname === '/dishes.png'
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName)
        // A development bundle URL can be reused with different contents.
        // Never hydrate a live response with scripts from an older build.
        try {
          const response = await fetch(request)
          if (response.ok && response.headers.get('cache-control')?.includes('immutable')) {
            await cache.put(request, response.clone())
          }
          return response
        } catch {
          return (await cache.match(request)) || Response.error()
        }
      })(),
    )
  }
})
