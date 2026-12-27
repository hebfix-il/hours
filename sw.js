const CACHE = 'hrs-v2-containment-safe-import';
const INDEX = new URL('index.html', self.registration.scope).href;
const STATIC = new Set(['./manifest.webmanifest', './icon.svg'].map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch(INDEX, {cache:'reload'});
    if (!response.ok || !(await response.clone().text()).includes('name="hours-safe-import" content="v1"')) throw new Error('Waiting for safe Hours HTML');
    const cache = await caches.open(CACHE);
    await cache.put(INDEX, response);
    await cache.addAll([...STATIC]);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => ['hrs-v1','hrs-v2-containment','hrs-v2-containment-privacy-copy'].includes(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) {
    const cleanFallback = async () => (await (await caches.open(CACHE)).match(INDEX)) || new Response('Offline', {status:503});
    event.respondWith((async () => {
      try {
        const response = await fetch(request, {cache:'reload'});
        if (response.ok && (await response.clone().text()).includes('name="hours-safe-import" content="v1"')) return response;
      } catch {}
      return cleanFallback();
    })());
  } else if (STATIC.has(request.url)) {
    event.respondWith(fetch(request).catch(async () => (await (await caches.open(CACHE)).match(request)) || Response.error()));
  }
});
