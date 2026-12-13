import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  PushState, getPushState, enablePush, disablePush, sendTestPush,
  loadReminderHour, saveReminderHour, formatHour,
} from '../utils/push';
import { DEFAULT_REMINDER_HOUR } from '../config';
import { LoaderIcon } from './Icons';
import { IOSInstallSteps } from './InstallBanner';

/** Shared state for "are reminders on for this device?" */
export const usePushState = () => {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    getPushState().then(setState).catch(() => setState('unsupported'));
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const run = async (fn: () => Promise<PushState | void>) => {
    setBusy(true);
    setError(null);
    try {
      const next = await fn();
      if (next) setState(next); else refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return {
    state, busy, error,
    turnOn: () => run(enablePush),
    turnOff: () => run(async () => { await disablePush(); return 'off'; }),
  };
};

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6 AM to 10 PM

export const NotificationSettings: React.FC = () => {
  const { currentUser } = useAuth();
  const { state, busy, error, turnOn, turnOff } = usePushState();
  const [hour, setHour] = useState<number>(DEFAULT_REMINDER_HOUR);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (currentUser) loadReminderHour(currentUser.id).then(h => { if (h !== null) setHour(h); });
  }, [currentUser]);

  const changeHour = async (h: number) => {
    if (!currentUser) return;
    const before = hour;
    setHour(h);
    setMessage(null);
    try {
      await saveReminderHour(currentUser.id, h);
      setMessage({ kind: 'ok', text: `Saved. Your daily reminder comes at ${formatHour(h)}.` });
    } catch (err) {
      setHour(before);
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not save.' });
    }
  };

  const test = async () => {
    setTesting(true);
    setMessage(null);
    try {
      await sendTestPush();
      setMessage({ kind: 'ok', text: 'Sent! It should appear on this device in a few seconds.' });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof Error ? err.message : 'Could not send.' });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-gray-200 dark:border-slate-700">
      <div className="p-6 border-b border-gray-200 dark:border-slate-700">
        <h3 className="text-xl font-semibold text-gray-800 dark:text-gray-100">🔔 Plant reminders</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Get one notification a day when your plants need water, turning or a new pot, even when Peave is closed.
        </p>
      </div>

      <div className="p-6 space-y-5">
        {state === null && <LoaderIcon className="w-5 h-5 animate-spin text-green-600" />}

        {state === 'needs-install' && (
          <div className="space-y-3">
            <p className="text-sm text-gray-700 dark:text-gray-300">
              On iPhone and iPad, notifications only work after you add Peave to your Home Screen:
            </p>
            <IOSInstallSteps />
            <p className="text-xs text-gray-500 dark:text-gray-400">Then open Peave from the new icon and come back here to turn reminders on.</p>
          </div>
        )}

        {state === 'unsupported' && (
          <p className="text-sm text-gray-700 dark:text-gray-300">
            This browser can't show notifications. Try Chrome on Android or a computer, or Safari on iPhone (after adding Peave to your Home Screen).
          </p>
        )}

        {state === 'blocked' && (
          <div className="text-sm text-gray-700 dark:text-gray-300 space-y-1">
            <p className="font-semibold text-amber-700 dark:text-amber-400">Notifications are blocked for Peave.</p>
            <p>To allow them: tap the lock or ⓘ icon next to the web address → Permissions (or Site settings) → Notifications → Allow. Then reload this page.</p>
          </div>
        )}

        {(state === 'off' || state === 'on') && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-800 dark:text-gray-100">Reminders on this device</p>
              <p className={`text-sm ${state === 'on' ? 'text-green-700 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`}>
                {state === 'on' ? 'On' : 'Off'}
              </p>
            </div>
            <button
              onClick={state === 'on' ? turnOff : turnOn}
              disabled={busy}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg font-semibold disabled:opacity-60 ${
                state === 'on'
                  ? 'border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-700'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              {busy && <LoaderIcon className="w-4 h-4 animate-spin" />}
              {state === 'on' ? 'Turn off' : 'Turn on reminders'}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label htmlFor="reminder-hour" className="font-medium text-gray-800 dark:text-gray-100">
            Daily reminder time
            <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">Your local time. Used on all your devices.</span>
          </label>
          <select
            id="reminder-hour"
            value={hour}
            onChange={e => changeHour(Number(e.target.value))}
            className="px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
          >
            {HOURS.map(h => <option key={h} value={h}>{formatHour(h)}</option>)}
          </select>
        </div>

        {state === 'on' && (
          <button
            onClick={test}
            disabled={testing}
            className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-lg border border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30 disabled:opacity-60"
          >
            {testing && <LoaderIcon className="w-4 h-4 animate-spin" />}
            Send a test notification
          </button>
        )}

        {(error || message) && (
          <p className={`text-sm ${error || message?.kind === 'error' ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-400'}`}>
            {error ?? message?.text}
          </p>
        )}
      </div>
    </div>
  );
};
