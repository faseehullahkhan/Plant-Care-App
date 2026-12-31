// Peave service worker
// - Lets phones install Peave like an app (home-screen icon, full screen)
// - Shows push notifications (plant reminders) even when Peave is closed
// - Opens Peave when a notification is tapped
// - Keeps the last loaded page so Peave still opens when the internet is down

const CACHE = 'peave-shell-v4';
const PHOTOS = 'peave-photos-v1'; // the user's saved plant photos, managed by services/photoCache.ts
const FONTS = 'peave-fonts-v1';
const SCOPE = self.registration.scope; // e.g. https://faseehullahkhan.github.io/Plant-Care-App/

// Save the main page and its app files straight away, so Peave opens offline even after the very first visit
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const page = await fetch(new Request(SCOPE, { cache: 'reload' }));
      if (page.ok) {
        const html = await page.clone().text();
        const files = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], SCOPE).href);
        await cache.addAll([...new Set(files)]);
        await cache.put(SCOPE, page);
      }
    } catch {
      /* offline during install: it will be saved on the next visit */
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('peave-') && ![CACHE, PHOTOS, FONTS].includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Page loads: try the internet first, fall back to the last saved copy when offline.
// App files in /assets/ have a unique name per version, so they're saved once and reused.
// Everything else (Supabase, AI, photos) goes straight to the network as before.
const isAppAsset = (url) => url.origin === self.location.origin && url.href.startsWith(SCOPE + 'assets/');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        // Only the app itself: the privacy pages must not replace the saved app
        if (res.ok && [new URL(SCOPE).pathname, new URL('index.html', SCOPE).pathname].includes(url.pathname)) {
          const cache = await caches.open(CACHE);
          cache.put(SCOPE, res.clone());
        }
        return res;
      } catch (err) {
        const cached = await caches.match(SCOPE);
        if (cached) return cached;
        throw err;
      }
    })());
    return;
  }

  if (isAppAsset(url)) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      const res = await fetch(req);
      if (res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone());
      }
      return res;
    })());
    return;
  }

  // Google Fonts: use the saved copy, and refresh the font list in the background
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith((async () => {
      const cache = await caches.open(FONTS);
      const cached = await cache.match(req);
      if (cached && url.hostname === 'fonts.gstatic.com') return cached;
      const fresh = fetch(req).then(async (res) => {
        if (res.ok || res.type === 'opaque') await cache.put(req, res.clone());
        return res;
      });
      if (!cached) return fresh;
      event.waitUntil(fresh.catch(() => undefined));
      return cached;
    })());
  }
});

// A push message from the Peave server (supabase/functions/push-reminders)
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  const title = data.title || 'Peave';
  const options = {
    body: data.body || 'Your plants need a little care today 🌿',
    icon: new URL('icon-192.png', SCOPE).href,
    badge: new URL('badge-96.png', SCOPE).href,
    tag: data.tag || 'peave',
    renotify: Boolean(data.tag),
    data: { url: new URL(data.url || './', SCOPE).href },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Tapping a notification: focus Peave if it's already open, otherwise open it
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || SCOPE;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(SCOPE) && 'focus' in client) {
        return client.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});

// The browser replaced this device's push subscription (rare). Tell the app next time it opens.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach((client) => client.postMessage({ type: 'peave-push-resubscribe' }));
  })());
});
