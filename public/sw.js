// Peave service worker
// - Lets phones install Peave like an app (home-screen icon, full screen)
// - Shows push notifications (plant reminders) even when Peave is closed
// - Opens Peave when a notification is tapped
// - Keeps the last loaded page so Peave still opens when the internet is down

const CACHE = 'peave-shell-v5';
const PHOTOS = 'peave-photos-v1'; // the user's saved plant photos, managed by services/photoCache.ts
const SCOPE = self.registration.scope; // e.g. https://faseehullahkhan.github.io/Plant-Care-App/

// Every build comes with a list of its files (precache.json, made in vite.config.ts)
const LIST = SCOPE + 'precache.json';

/**
 * Save the newest version of the app: files first, the page last, so a half-finished download
 * can never break the saved app. Returns true if the page changed.
 */
const saveLatest = async () => {
  const [page, list] = await Promise.all([fetch(SCOPE, { cache: 'no-cache' }), fetch(LIST, { cache: 'no-cache' })]);
  if (!page.ok || !list.ok) return false;
  const cache = await caches.open(CACHE);
  const [html, before, oldList] = await Promise.all([
    page.clone().text(),
    cache.match(SCOPE).then((r) => r && r.text()),
    cache.match(LIST).then((r) => (r ? r.json() : [])),
  ]);
  const files = (await list.clone().json()).map((f) => SCOPE + f);
  const have = new Set((await cache.keys()).map((r) => r.url));
  await cache.addAll(files.filter((f) => !have.has(f)));
  await cache.put(LIST, list);
  await cache.put(SCOPE, page);
  // Keep this version and the one before it (it may still be open), remove older files
  const keep = new Set([SCOPE, LIST, ...files, ...oldList.map((f) => SCOPE + f)]);
  await Promise.all([...have].filter((u) => !keep.has(u)).map((u) => cache.delete(u)));
  return Boolean(before) && before !== html;
};

self.addEventListener('install', (event) => {
  event.waitUntil(saveLatest().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('peave-') && ![CACHE, PHOTOS].includes(k)).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

// Page loads: open the saved app at once, then look for a new version in the background.
// App files in /assets/ have a unique name per version, so they're saved once and reused.
// Everything else (Supabase, AI, photos) goes straight to the network as before.
const APP_PATHS = [new URL(SCOPE).pathname, new URL('index.html', SCOPE).pathname];
const isAppAsset = (url) => url.origin === self.location.origin && url.href.startsWith(SCOPE + 'assets/');

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate') {
    if (!APP_PATHS.includes(url.pathname)) return; // the privacy pages are normal web pages
    event.respondWith((async () => {
      const saved = await caches.match(SCOPE);
      if (!saved) return fetch(req);
      event.waitUntil(saveLatest().then(async (changed) => {
        if (!changed) return;
        const windows = await self.clients.matchAll({ type: 'window' });
        windows.forEach((client) => client.postMessage({ type: 'peave-updated' }));
      }).catch(() => undefined)); // offline: the saved app is fine
      return saved;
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
