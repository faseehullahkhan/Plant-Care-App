// Push notifications and "install as an app" helpers.
// Push = the Peave server can send plant reminders to this phone or computer even when Peave is closed.
import { supabase } from '../lib/supabase';
import { VAPID_PUBLIC_KEY } from '../config';

const PUSH_ON_KEY = 'peave_push_on'; // remembered per browser so the app doesn't show duplicate local alerts

export type PushState =
  | 'unsupported'      // this browser can't do push at all
  | 'needs-install'    // iPhone/iPad: must be added to the Home Screen first
  | 'blocked'          // the user blocked notifications in browser settings
  | 'off'              // supported, not turned on yet
  | 'on';              // this device will get reminders

// ---------- Device checks ----------

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); // iPadOS pretends to be a Mac

/** True when Peave was opened from the home-screen icon (installed), not a browser tab. */
export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// ---------- Service worker ----------

/** Register the service worker (installable app + push). Safe to call more than once. */
export const registerServiceWorker = async (): Promise<ServiceWorkerRegistration | null> => {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const base = import.meta.env.BASE_URL; // "/" locally, "/Plant-Care-App/" on GitHub Pages
    return await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
  } catch (err) {
    console.warn('Service worker registration failed', err);
    return null;
  }
};

const getRegistration = async () => {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)) ?? registerServiceWorker();
};

const urlBase64ToUint8Array = (base64: string) => {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

const currentSubscription = async () => {
  const reg = await getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
};

// ---------- State ----------

export const getPushState = async (): Promise<PushState> => {
  if (!pushSupported()) return isIOS() && !isStandalone() ? 'needs-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const sub = Notification.permission === 'granted' ? await currentSubscription() : null;
  const on = !!sub && localStorage.getItem(PUSH_ON_KEY) === '1';
  return on ? 'on' : 'off';
};

/** True if this browser gets server push reminders (so the app shouldn't also pop up its own). */
export const pushIsOnHere = () => localStorage.getItem(PUSH_ON_KEY) === '1';

// ---------- Turn on / off ----------

const saveSubscription = async (sub: PushSubscription) => {
  const data = sub.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: data.keys?.p256dh ?? '',
    p_auth: data.keys?.auth ?? '',
    p_user_agent: navigator.userAgent.slice(0, 300),
    p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || null,
  });
  if (error) throw new Error('Could not save notification settings. Please check your internet and try again.');
};

/** Ask permission and connect this device to Peave's reminders. */
export const enablePush = async (): Promise<PushState> => {
  if (!pushSupported()) return getPushState();
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';

  const reg = await getRegistration();
  if (!reg) throw new Error('Notifications need a secure (https) connection.');
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  // If the key changed since this device subscribed, start fresh
  const key = sub?.options.applicationServerKey;
  if (sub && key && btoa(String.fromCharCode(...new Uint8Array(key))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') !== VAPID_PUBLIC_KEY) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }
  await saveSubscription(sub);
  localStorage.setItem(PUSH_ON_KEY, '1');
  return 'on';
};

/** Stop reminders on this device (other devices keep theirs). */
export const disablePush = async (): Promise<void> => {
  localStorage.removeItem(PUSH_ON_KEY);
  const sub = await currentSubscription().catch(() => null);
  if (!sub) return;
  await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  await sub.unsubscribe().catch(() => undefined);
};

/** If the browser renewed this device's subscription, save the new one (called on app start). */
export const refreshPushSubscription = async () => {
  if (!pushSupported() || Notification.permission !== 'granted' || !pushIsOnHere()) return;
  const sub = await currentSubscription();
  if (sub) await saveSubscription(sub).catch(err => console.warn(err));
  else await enablePush().catch(err => console.warn(err));
};

export const sendTestPush = async (): Promise<void> => {
  const sub = await currentSubscription();
  const { error } = await supabase.functions.invoke('push-reminders', {
    body: { action: 'test', endpoint: sub?.endpoint },
  });
  if (error) {
    let message = 'Could not send a test notification. Please try again.';
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch { /* keep the default message */ }
    throw new Error(message);
  }
};

// ---------- Reminder time ----------

export const loadReminderHour = async (userId: string): Promise<number | null> => {
  const { data } = await supabase.from('profiles').select('reminder_hour').eq('id', userId).maybeSingle();
  return (data?.reminder_hour as number | undefined) ?? null;
};

export const saveReminderHour = async (userId: string, hour: number) => {
  const { error } = await supabase.from('profiles').update({ reminder_hour: hour }).eq('id', userId);
  if (error) throw new Error('Could not save your reminder time.');
};

export const formatHour = (h: number) => {
  const suffix = h < 12 ? 'AM' : 'PM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:00 ${suffix}`;
};

// ---------- Local alerts while Peave is open ----------

/** Show a notification from the page. Android Chrome only allows this through the service worker. */
export const showLocalNotification = async (title: string, options: NotificationOptions) => {
  const reg = await getRegistration().catch(() => null);
  if (reg) {
    await reg.showNotification(title, {
      icon: `${import.meta.env.BASE_URL}icon-192.png`,
      badge: `${import.meta.env.BASE_URL}badge-96.png`,
      ...options,
    });
    return;
  }
  try {
    new Notification(title, options);
  } catch {
    /* some phones don't allow page notifications at all */
  }
};
