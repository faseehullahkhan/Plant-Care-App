/** True if the saved copy of Peave (public/sw.js) is newer than the one that is running now. */
export const newVersionSaved = async (): Promise<boolean> => {
  const running = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute('src');
  if (import.meta.env.DEV || !running || !('caches' in window)) return false;
  try {
    const saved = await caches.match(new URL(import.meta.env.BASE_URL, window.location.origin).href);
    return saved ? !(await saved.text()).includes(running) : false;
  } catch {
    return false;
  }
};
