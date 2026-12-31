import React, { useSyncExternalStore } from 'react';
import { musicIsOn, onMusicChange, setMusicOn } from '../utils/ambientMusic';
import { MusicIcon, MusicOffIcon } from './Icons';

export const useMusic = () => useSyncExternalStore(onMusicChange, musicIsOn);

/** Turns the soft background tune on or off (top of every page). */
export const MusicButton: React.FC = () => {
  const on = useMusic();
  return (
    <button
      onClick={() => setMusicOn(!on)}
      aria-label={on ? 'Turn music off' : 'Turn music on'}
      aria-pressed={on}
      className="w-10 h-10 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
    >
      {on ? <MusicIcon className="w-6 h-6" /> : <MusicOffIcon className="w-6 h-6" />}
    </button>
  );
};

/** The same switch, with an explanation, for Settings. */
export const MusicSettings: React.FC = () => {
  const on = useMusic();
  return (
    <section className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-gray-200 dark:border-slate-700 p-6 flex items-center gap-4">
      <div className="flex-1">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Soft background music</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">A quiet tune while Peave is open. It stops when you leave the app.</p>
      </div>
      <button
        role="switch"
        aria-checked={on}
        aria-label="Soft background music"
        onClick={() => setMusicOn(!on)}
        className={`shrink-0 w-14 h-8 p-1 rounded-full transition-colors ${on ? 'bg-green-600' : 'bg-gray-400 dark:bg-slate-600'}`}
      >
        <span className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-6' : ''}`} />
      </button>
    </section>
  );
};
