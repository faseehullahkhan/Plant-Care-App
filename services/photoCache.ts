// Keeps a copy of the user's own plant photos on this device, so they show offline
// and aren't downloaded again every day (saves mobile data).
// Photo paths never change once uploaded, so a saved copy is always the right one.

const CACHE = 'peave-photos-v1'; // public/sw.js leaves this cache alone

const objectUrls = new Map<string, string>(); // path -> blob: URL for this visit

const cacheAvailable = () => 'caches' in window; // missing on plain http
const keyFor = (path: string) => `${window.location.origin}${import.meta.env.BASE_URL}saved-photo/${path}`;

/** A local link to the saved photo, or null if this device doesn't have it. */
export const getSavedPhoto = async (path: string): Promise<string | null> => {
  const ready = objectUrls.get(path);
  if (ready) return ready;
  if (!cacheAvailable()) return null;
  try {
    const hit = await (await caches.open(CACHE)).match(keyFor(path));
    if (!hit) return null;
    const url = objectUrls.get(path) ?? URL.createObjectURL(await hit.blob());
    objectUrls.set(path, url);
    return url;
  } catch {
    return null;
  }
};

/** Save a photo for offline use. Runs in the background; failing is fine. */
export const savePhoto = async (path: string, url: string): Promise<void> => {
  if (!cacheAvailable() || !url) return;
  try {
    const cache = await caches.open(CACHE);
    if (await cache.match(keyFor(path))) return;
    const res = await fetch(url);
    if (res.ok) await cache.put(keyFor(path), res);
  } catch (err) {
    console.warn('Could not save a photo for offline use', err);
  }
};

/** Remove saved plant photos that no longer belong to any plant (profile photos are kept). */
export const prunePlantPhotos = async (keepPaths: string[]): Promise<void> => {
  if (!cacheAvailable()) return;
  try {
    const keep = new Set(keepPaths.map(keyFor));
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      if (/\/plant-[^/]+$/.test(req.url) && !keep.has(req.url)) await cache.delete(req);
    }
  } catch { /* nothing to clean */ }
};

export const clearSavedPhotos = async (): Promise<void> => {
  objectUrls.forEach(url => URL.revokeObjectURL(url));
  objectUrls.clear();
  if (cacheAvailable()) await caches.delete(CACHE).catch(() => false);
};
