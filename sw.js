// NovaChart service worker: uygulama kabuğu önbelleğe alınır, dış API istekleri her zaman ağa gider
const CACHE = 'novachart-v32';
const SHELL = ['./', './index.html', './app.html', './novachart.html', './klinecharts.min.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './maskable-512.png', './screenshot-telefon.png', './screenshot-masaustu.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && !k.startsWith('nova-ai')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // veri kaynakları (Binance vb.) önbelleğe girmez
  e.respondWith(
    caches.match(req, { ignoreSearch: url.pathname.endsWith('/') }).then(hit =>
      hit ||
      fetch(req).then(res => {
        if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
        return res;
      }).catch(() => caches.match('./'))
    )
  );
});

// Web Push: sunucudan gelen alarm bildirimini göster (sayfa kapalıyken de çalışır)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { }
  e.waitUntil(self.registration.showNotification(d.title || 'NovaChart', {
    body: d.body || 'Fiyat alarmı tetiklendi',
    tag: d.tag || 'novachart',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    data: { url: d.url || './' },
    vibrate: [120, 60, 120],
  }));
});

// Bildirime dokununca uygulamayı aç / öne getir
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      for (const c of cs) { if ('focus' in c) return c.focus(); }
      return self.clients.openWindow('./');
    })
  );
});
