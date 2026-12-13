// "Install Peave" support.
// Android and desktop Chrome/Edge fire a "beforeinstallprompt" event that lets us show our own Install button.
// It fires early, so we catch it as soon as the app loads (see index.tsx) and keep it until the user taps Install.
import { isIOS, isStandalone } from './push';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());

export const captureInstallPrompt = () => {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own button instead of the browser's mini bar
    deferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
};

export const onInstallChange = (fn: () => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

/** How Peave can be installed on this device right now. */
export const installMode = (): 'installed' | 'prompt' | 'ios' | 'none' => {
  if (isStandalone()) return 'installed';
  if (deferredPrompt) return 'prompt';
  if (isIOS()) return 'ios';
  return 'none';
};

/** Is this Safari on iPhone? (Other iPhone browsers can't add to the Home Screen in the same way on older iOS.) */
export const isIOSSafari = () => isIOS() && /safari/i.test(navigator.userAgent) && !/crios|fxios|edgios|opios/i.test(navigator.userAgent);

export const promptInstall = async (): Promise<boolean> => {
  if (!deferredPrompt) return false;
  const event = deferredPrompt;
  deferredPrompt = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  notify();
  return outcome === 'accepted';
};
