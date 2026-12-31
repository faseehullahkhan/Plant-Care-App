import React from 'react';
import { Reminder, ReminderType } from '../types';
import { reminderText, describeWhen } from '../utils/reminders';
import { BellIcon, CalendarIcon, CheckIcon, LoaderIcon, PhoneIcon, PotIcon, TurnIcon, WaterDropIcon } from './Icons';
import { WeatherArt } from './WeatherArt';
import { usePushState } from './NotificationSettings';

const TASK = {
  water: { Icon: WaterDropIcon, tint: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' },
  rotate: { Icon: TurnIcon, tint: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' },
  repot: { Icon: PotIcon, tint: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300' },
} as const;

const TaskIcon: React.FC<{ type: ReminderType; small?: boolean }> = ({ type, small }) => {
  const { Icon, tint } = TASK[type];
  return (
    <span className={`shrink-0 rounded-full flex items-center justify-center ${tint} ${small ? 'w-6 h-6' : 'w-10 h-10'}`}>
      <Icon className={small ? 'w-4 h-4' : 'w-6 h-6'} />
    </span>
  );
};

interface RemindersPanelProps {
  reminders: Reminder[];
  onDone: (reminder: Reminder) => void;
  onWaterAll: (plantIds: string[]) => void;
  onOpenSettings: () => void;
}

export const RemindersPanel: React.FC<RemindersPanelProps> = ({ reminders, onDone, onWaterAll, onOpenSettings }) => {
  const push = usePushState();

  const due = reminders.filter(r => r.daysLeft <= 0);
  const thirsty = due.filter(r => r.type === 'water' && !r.skip);
  const upcoming = reminders.filter(r => r.daysLeft > 0 && r.daysLeft <= 7).slice(0, 5);

  return (
    <section className="mb-8 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-200 dark:border-slate-700 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
          <CalendarIcon className="w-5 h-5 text-green-600" />
          Today's plant care {due.length > 0 && <span className="text-sm font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">{due.length}</span>}
        </h2>
        {push.state === 'off' && (
          <button onClick={push.turnOn} disabled={push.busy} className="inline-flex items-center gap-2 text-sm px-3 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-60">
            {push.busy ? <LoaderIcon className="w-4 h-4 animate-spin" /> : <BellIcon className="w-4 h-4" />} Turn on reminders
          </button>
        )}
        {push.state === 'on' && (
          <button onClick={onOpenSettings} className="inline-flex items-center gap-1.5 text-xs text-green-700 dark:text-green-400 hover:underline"><BellIcon className="w-4 h-4" /> Daily reminders are on. Change time</button>
        )}
        {push.state === 'needs-install' && (
          <button onClick={onOpenSettings} className="inline-flex items-center gap-1.5 text-xs text-left text-gray-600 dark:text-gray-400 hover:underline"><PhoneIcon className="w-4 h-4 shrink-0" /> Add Peave to your Home Screen to get reminders</button>
        )}
        {push.state === 'blocked' && (
          <button onClick={onOpenSettings} className="text-xs text-gray-500 hover:underline">Notifications are blocked. See how to fix it</button>
        )}
      </div>
      {push.error && <p className="-mt-2 mb-3 text-sm text-red-600 dark:text-red-400">{push.error}</p>}

      {due.length === 0 ? (
        <p className="text-sm text-gray-600 dark:text-gray-400">All done for today. Your plants are happy.</p>
      ) : (
        <>
        {thirsty.length > 1 && (
          <button onClick={() => onWaterAll(thirsty.map(r => r.plantId))} className="mb-2 w-full sm:w-auto h-11 px-5 inline-flex items-center justify-center gap-2 rounded-full bg-sky-700 text-white text-sm font-bold hover:bg-sky-800">
            <WaterDropIcon className="w-5 h-5" /> I watered all {thirsty.length}
          </button>
        )}
        <ul className="divide-y divide-gray-100 dark:divide-slate-700">
          {due.map(r => {
            const t = reminderText[r.type];
            return (
              <li key={`${r.plantId}-${r.type}`} className="flex items-center justify-between gap-3 py-2.5">
                <TaskIcon type={r.type} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-800 dark:text-gray-200">{t.verb} <span className="font-semibold">{r.plantName}</span></p>
                  {r.skip ? (
                    <p className="text-xs text-sky-700 dark:text-sky-400"><WeatherArt kind="rain" className="inline w-5 h-5 -mt-0.5" /> {r.note}</p>
                  ) : (
                    <p className={`text-xs ${r.daysLeft < 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
                      {r.note ? <><WeatherArt kind="hot" className="inline w-5 h-5 -mt-0.5" /> {r.note}</> : describeWhen(r.daysLeft)}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => onDone(r)}
                  className="shrink-0 h-11 flex items-center gap-1 text-sm font-semibold px-4 rounded-lg border border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30"
                >
                  <CheckIcon className="w-4 h-4" /> Done
                </button>
              </li>
            );
          })}
        </ul>
        </>
      )}

      {upcoming.length > 0 && (
        <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-700">
          <p className="text-sm font-semibold text-gray-600 dark:text-gray-400 mb-2">Coming up this week</p>
          <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            {upcoming.map(r => (
              <li key={`${r.plantId}-${r.type}`} className="flex items-center gap-2"><TaskIcon type={r.type} small /> {reminderText[r.type].verb} {r.plantName} {describeWhen(r.daysLeft)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
