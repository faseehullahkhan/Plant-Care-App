// "Sunlight follows your cursor": any element with the class "spotlight" gets
// --mx / --my CSS variables with the pointer position, used by the glow in index.html.
export const enableSpotlight = () => {
  if (typeof window === 'undefined') return;
  window.addEventListener(
    'pointermove',
    (e) => {
      const el = (e.target as HTMLElement | null)?.closest?.('.spotlight') as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    },
    { passive: true },
  );
};
