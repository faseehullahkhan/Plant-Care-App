import { Plant, Reminder, ReminderType } from '../types';
import { adjustWatering, DayWeather } from '../supabase/functions/push-reminders/weatherRules';
import { pushIsOnHere, showLocalNotification } from './push';

const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (d: Date) => {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const addDays = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d;
};

const makeReminder = (plant: Plant, type: ReminderType, dueDate: Date): Reminder => ({
  plantId: plant.id,
  plantName: plant.nickname || plant.name,
  type,
  dueDate,
  daysLeft: Math.round((startOfDay(dueDate).getTime() - startOfDay(new Date()).getTime()) / DAY_MS),
});

/**
 * Work out the next water / rotate / repot date for every plant.
 * With today's Karachi weather, watering follows the same rules as the daily notification:
 * a day early on hot days for outdoor pots, and "you can skip" for exposed pots when it rains.
 */
export const getReminders = (plants: Plant[], today?: DayWeather | null): Reminder[] => {
  const reminders: Reminder[] = [];

  for (const plant of plants) {
    // Water: last watered + watering frequency, adjusted for the weather
    const water = makeReminder(plant, 'water', addDays(plant.lastWatered, plant.wateringFrequency));
    const adj = adjustWatering(water.daysLeft, plant.spot, today ?? null);
    reminders.push({ ...water, daysLeft: adj.daysLeft, note: adj.note, skip: adj.skip });

    // Rotate: last rotated (or the day it was added) + rotate interval
    if (plant.rotateEveryDays) {
      const from = plant.lastRotated || plant.addedAt || plant.lastWatered;
      reminders.push(makeReminder(plant, 'rotate', addDays(from, plant.rotateEveryDays)));
    }

    // Repot: last repotted (or the day it was added) + months
    if (plant.repotEveryMonths) {
      const from = plant.lastRepotted || plant.addedAt || plant.lastWatered;
      const due = new Date(from);
      due.setMonth(due.getMonth() + plant.repotEveryMonths);
      reminders.push(makeReminder(plant, 'repot', due));
    }
  }

  return reminders.sort((a, b) => a.daysLeft - b.daysLeft);
};

export const reminderText: Record<ReminderType, { verb: string; emoji: string; done: string }> = {
  water: { verb: 'Water', emoji: '💧', done: 'Watered' },
  rotate: { verb: 'Turn the pot of', emoji: '🔄', done: 'Turned' },
  repot: { verb: 'Repot', emoji: '🪴', done: 'Repotted' },
};

export const describeWhen = (daysLeft: number) => {
  if (daysLeft < -1) return `${Math.abs(daysLeft)} days overdue`;
  if (daysLeft === -1) return '1 day overdue';
  if (daysLeft === 0) return 'today';
  if (daysLeft === 1) return 'tomorrow';
  return `in ${daysLeft} days`;
};

// ---------- Alerts while Peave is open ----------
// When push notifications are on for this device, the Peave server sends one daily reminder
// (see supabase/functions/push-reminders), even when the app is closed. Then the app doesn't pop up
// its own alerts too. Without push, the app still alerts while it's open, as before.

const NOTIFIED_KEY = 'peave_notified';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

/** Show one notification per due task per day (so we don't spam the user). */
export const sendDueNotifications = (reminders: Reminder[]) => {
  if (!notificationsSupported() || Notification.permission !== 'granted' || pushIsOnHere()) return;

  const today = new Date().toDateString();
  let sent: Record<string, string> = {};
  try {
    sent = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
  } catch {
    sent = {};
  }

  for (const r of reminders) {
    if (r.daysLeft > 0 || r.skip) continue;
    const key = `${r.plantId}:${r.type}`;
    if (sent[key] === today) continue;

    const { verb, emoji } = reminderText[r.type];
    // Through the service worker: Android Chrome throws an error for "new Notification(...)"
    void showLocalNotification(`${emoji} ${verb} ${r.plantName}`, {
      body: r.note ? `${r.note}.` : r.daysLeft < 0 ? `This is ${describeWhen(r.daysLeft)}.` : 'Due today.',
      tag: key,
    });
    sent[key] = today;
  }

  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(sent));
};
