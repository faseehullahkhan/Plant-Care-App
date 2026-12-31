/** Fade out the opening screen (drawn in index.html) once there is something to show. */
export const hideSplash = () => {
  const splash = document.getElementById('splash');
  if (!splash || splash.classList.contains('done')) return;
  splash.classList.add('done');
  setTimeout(() => splash.remove(), 400);
};
