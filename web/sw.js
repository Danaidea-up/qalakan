const V = 'qala-__BUILD__';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V).map(n => caches.delete(n)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const keep = r => { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; };
  if (/\/(a|vendor|fonts)\//.test(u.pathname)) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request)));
});
