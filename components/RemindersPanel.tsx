import React, { useState } from 'react';
import { Reminder } from '../types';
import { reminderText, describeWhen, notificationsSupported, requestNotificationPermission } from '../utils/reminders';
import { CheckIcon, ClockIcon } from './Icons';

interface RemindersPanelProps {
  reminders: Reminder[];
  onDone: (reminder: Reminder) => void;
}

export const RemindersPanel: React.FC<RemindersPanelProps> = ({ reminders, onDone }) => {
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(
    notificationsSupported() ? Notification.permission : 'unsupported'
  );

  const due = reminders.filter(r => r.daysLeft <= 0);
  const upcoming = reminders.filter(r => r.daysLeft > 0 && r.daysLeft <= 7).slice(0, 5);

  const enableNotifications = async () => {
    setPermission(await requestNotificationPermission());
  };

  return (
    <section className="mb-8 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-200 dark:border-slate-700 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
          <ClockIcon className="w-5 h-5 text-green-600" />
          Today's plant care {due.length > 0 && <span className="text-sm font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">{due.length}</span>}
        </h2>
        {permission === 'default' && (
          <button onClick={enableNotifications} className="text-sm px-3 py-1.5 rounded-lg bg-green-600 text-white hover:bg-green-700">
            🔔 Turn on reminders
          </button>
        )}
        {permission === 'granted' && <span className="text-xs text-green-700 dark:text-green-400">🔔 Reminders on (while Peave is open)</span>}
        {permission === 'denied' && <span className="text-xs text-gray-500">Notifications are blocked in your browser settings</span>}
      </div>

      {due.length === 0 ? (
        <p className="text-sm text-gray-600 dark:text-gray-400">All done for today. Your plants are happy 🌿</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-slate-700">
          {due.map(r => {
            const t = reminderText[r.type];
            return (
              <li key={`${r.plantId}-${r.type}`} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-medium text-gray-800 dark:text-gray-200">{t.emoji} {t.verb} <span className="font-semibold">{r.plantName}</span></p>
                  <p className={`text-xs ${r.daysLeft < 0 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>{describeWhen(r.daysLeft)}</p>
                </div>
                <button
                  onClick={() => onDone(r)}
                  className="shrink-0 flex items-center gap-1 text-sm px-3 py-1.5 rounded-lg border border-green-600 text-green-700 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/30"
                >
                  <CheckIcon className="w-4 h-4" /> Done
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {upcoming.length > 0 && (
        <div className="mt-4 pt-3 border-t border-gray-100 dark:border-slate-700">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 mb-2">Coming up this week</p>
          <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-400">
            {upcoming.map(r => (
              <li key={`${r.plantId}-${r.type}`}>{reminderText[r.type].emoji} {reminderText[r.type].verb} {r.plantName} · {describeWhen(r.daysLeft)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
