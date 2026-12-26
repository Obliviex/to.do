// Lets the app open without internet. The network always comes first, so a new
// version shows up right away; the saved copy is only used when offline.
const CACHE = 'to.do'
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com']

// Saved files are the same for everyone, so a Vary header must not hide them.
const saved = (request) => caches.match(request, { ignoreVary: true })

// Saves the page with the files it needs, and drops files from older versions.
async function savePage(response) {
  const cache = await caches.open(CACHE)
  const html = await response.clone().text()
  const files = [...new Set(html.match(/\/assets\/[^"']+/g))]
  await cache.addAll(files)
  await cache.put('/', response)
  for (const request of await cache.keys()) {
    const { origin, pathname } = new URL(request.url)
    if (origin === location.origin && pathname.startsWith('/assets/') && !files.includes(pathname)) await cache.delete(request)
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting()
  event.waitUntil(fetch('/').then(savePage))
})

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

// A click on a reminder brings the app back.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then((pages) => {
    const page = pages.find((p) => !new URL(p.url).pathname.startsWith('/about'))
    return page ? page.focus() : self.clients.openWindow('/')
  }))
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  const own = url.origin === location.origin
  if (request.method !== 'GET' || url.pathname.startsWith('/about') || !(own || FONTS.includes(url.hostname))) return

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok && url.pathname === '/') event.waitUntil(savePage(response.clone()).catch(() => {}))
      return response
    }).catch(async () => (await saved('/')) ?? Response.error()))
    return
  }

  event.respondWith(fetch(request).then((response) => {
    if (response.ok || response.type === 'opaque') {
      const copy = response.clone()
      event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)))
    }
    return response
  }).catch(async () => (await saved(request)) ?? Response.error()))
})
