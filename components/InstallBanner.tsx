import React, { useEffect, useState } from 'react';
import { installMode, isIOSSafari, onInstallChange, promptInstall } from '../utils/install';
import { XIcon } from './Icons';

const DISMISS_KEY = 'peave_install_dismissed_at';
const DISMISS_DAYS = 14;

const IOSShareGlyph = () => (
  <svg viewBox="0 0 24 24" className="inline w-4 h-4 -mt-0.5 mx-0.5 text-sky-600" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
    <path d="M12 3v12M8 7l4-4 4 4" />
    <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
);

/** The 3 steps to add Peave to the Home Screen on iPhone / iPad. */
export const IOSInstallSteps: React.FC = () => (
  <ol className="text-sm text-gray-700 dark:text-gray-300 space-y-1.5 list-decimal list-inside">
    {!isIOSSafari() && <li>Open this page in <span className="font-semibold">Safari</span>.</li>}
    <li>Tap the Share button <IOSShareGlyph /> at the bottom (or top) of the screen.</li>
    <li>Scroll down and tap <span className="font-semibold">Add to Home Screen</span>.</li>
    <li>Tap <span className="font-semibold">Add</span>. Peave now opens like an app.</li>
  </ol>
);

const recentlyDismissed = () => {
  const at = Number(localStorage.getItem(DISMISS_KEY) || 0);
  return Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
};

/** "Install Peave" card on the dashboard. Hidden once installed, or for 2 weeks after "Not now". */
export const InstallBanner: React.FC = () => {
  const [mode, setMode] = useState(installMode());
  const [hidden, setHidden] = useState(recentlyDismissed());
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => onInstallChange(() => setMode(installMode())), []);

  if (hidden || mode === 'installed' || mode === 'none') return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  };

  const install = async () => {
    if (mode === 'prompt') {
      await promptInstall();
      setMode(installMode());
    } else {
      setShowSteps(s => !s);
    }
  };

  return (
    <section className="mb-6 relative overflow-hidden rounded-xl border border-green-200 dark:border-green-900 bg-gradient-to-r from-green-50 to-lime-50 dark:from-green-950/40 dark:to-slate-800 p-4 sm:p-5">
      <button onClick={dismiss} aria-label="Not now" className="absolute top-3 right-3 p-1 rounded-full text-gray-500 hover:bg-white/70 dark:hover:bg-slate-700">
        <XIcon className="w-4 h-4" />
      </button>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 pr-6">
        <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className="w-12 h-12 rounded-xl shadow-sm shrink-0" />
        <div className="flex-1">
          <p className="font-bold text-gray-900 dark:text-gray-100">Get the Peave app</p>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Add Peave to your home screen: it opens in one tap, works full screen, and can remind you to water even when it's closed.
          </p>
        </div>
        <button onClick={install} className="shrink-0 px-4 py-2 rounded-lg bg-green-600 text-white font-semibold hover:bg-green-700">
          {mode === 'prompt' ? 'Install' : showSteps ? 'Hide steps' : 'Show me how'}
        </button>
      </div>
      {mode === 'ios' && showSteps && (
        <div className="mt-4 pt-4 border-t border-green-200 dark:border-green-900">
          <IOSInstallSteps />
        </div>
      )}
    </section>
  );
};
