// Offline support for "My plants".
// 1. The last loaded plants are saved on this device, so the garden opens without internet.
// 2. Every change (watered, notes, nickname...) is first written to a small waiting list here,
//    then sent to Supabase. Without internet it stays on the list and is sent later.
import { supabase } from '../lib/supabase';
import { Plant } from '../types';
import * as plantsRepo from './plantsRepo';
import { clearSavedPhotos, getSavedPhoto } from './photoCache';

// "undone": watering times the user took back, so merging doesn't bring them back
export type Changes = Partial<Plant> & { undone?: string[] };
type Pending = Record<string, Changes>; // plant id -> changed fields

const plantsKey = (userId: string) => `peave_saved_plants_${userId}`;
const pendingKey = (userId: string) => `peave_pending_${userId}`;

export const readJson = <T>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export const writeJson = (key: string, value: unknown): boolean => {
  try {
    // JSON drops "undefined", but a cleared nickname or spot must be remembered: store it as null
    localStorage.setItem(key, JSON.stringify(value, (_k, v) => (v === undefined ? null : v)));
    return true;
  } catch {
    return false; // storage full or blocked
  }
};

const nullsToUndefined = <T extends object>(obj: T): T =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, v === null ? undefined : v])) as T;

// ---------- Saved plants ----------

export const savePlants = (userId: string, plants: Plant[]) =>
  // Photo links expire, so only the photo's path is kept; the photo itself is in the photo cache
  writeJson(plantsKey(userId), plants.map(p => ({ ...p, imageUrl: '' })));

export const loadSavedPlants = async (userId: string): Promise<Plant[] | null> => {
  const saved = readJson<Plant[]>(plantsKey(userId));
  if (!Array.isArray(saved)) return null;
  return Promise.all(saved.map(async p => ({
    ...nullsToUndefined(p),
    imageUrl: (p.photoPath && await getSavedPhoto(p.photoPath)) || '',
  })));
};

// ---------- Waiting list of changes ----------

const readPending = (userId: string): Pending => {
  const pending = readJson<Pending>(pendingKey(userId)) ?? {};
  return Object.fromEntries(Object.entries(pending).map(([id, c]) => [id, nullsToUndefined(c)]));
};

const writePending = (userId: string, pending: Pending) => {
  if (Object.keys(pending).length) return writeJson(pendingKey(userId), pending);
  localStorage.removeItem(pendingKey(userId));
  return true;
};

export const pendingCount = (userId: string) => Object.keys(readPending(userId)).length;

/** Remember a change until it's saved online. Returns false if this device can't store it. */
export const queueChange = (userId: string, plantId: string, changes: Changes): boolean => {
  const pending = readPending(userId);
  const undone = [...(pending[plantId]?.undone ?? []), ...(changes.undone ?? [])];
  pending[plantId] = { ...pending[plantId], ...changes, ...(undone.length ? { undone } : {}) };
  return writePending(userId, pending);
};

/** Forget changes for a plant that was deleted. */
export const dropChanges = (userId: string, plantId: string) => {
  const pending = readPending(userId);
  delete pending[plantId];
  writePending(userId, pending);
};

const time = (iso?: string) => (iso ? new Date(iso).getTime() : 0);
const latest = (a?: string, b?: string) => (time(a) >= time(b) ? a : b);

/**
 * Combine a waiting change with the plant as it is online now. The same plant may have been
 * watered or measured on another phone meanwhile: keep both records instead of overwriting one.
 */
export const mergeChanges = (server: Plant, changes: Changes): Partial<Plant> => {
  const { undone = [], ...rest } = changes;
  const merged: Partial<Plant> = { ...rest };
  const takenBack = new Set(undone.map(time));
  const keep = (iso?: string) => (iso && !takenBack.has(time(iso)) ? iso : undefined);
  if (changes.lastWatered) merged.lastWatered = latest(keep(changes.lastWatered), keep(server.lastWatered)) ?? changes.lastWatered;
  if (changes.lastRotated) merged.lastRotated = latest(changes.lastRotated, server.lastRotated);
  if (changes.lastRepotted) merged.lastRepotted = latest(changes.lastRepotted, server.lastRepotted);
  if (changes.wateringHistory) {
    const byTime = new Map([...server.wateringHistory, ...changes.wateringHistory].map(d => [time(d), d]));
    merged.wateringHistory = [...byTime.entries()].sort((a, b) => b[0] - a[0]).map(([, d]) => d).filter(d => keep(d)).slice(0, 10);
  }
  if (changes.growthHistory) {
    const byId = new Map([...(server.growthHistory ?? []), ...changes.growthHistory].map(g => [g.id, g]));
    merged.growthHistory = [...byId.values()].sort((a, b) => time(a.date) - time(b.date));
  }
  return merged;
};

/** Show waiting changes on top of plants loaded from the internet. */
export const applyPending = (userId: string, plants: Plant[]): Plant[] => {
  const pending = readPending(userId);
  return plants.map(p => (pending[p.id] ? { ...p, ...mergeChanges(p, pending[p.id]) } : p));
};

const NEEDS_MERGE: (keyof Plant)[] = ['lastWatered', 'lastRotated', 'lastRepotted', 'wateringHistory', 'growthHistory'];

/** Send one user's waiting changes. Returns an error message if the database refused one. */
const sendPending = async (userId: string): Promise<string | null> => {
  // Without a valid login the database would quietly ignore the update, and the change would be lost
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== userId) return null;

  let refused: string | null = null;
  const tried = new Map<string, string>(); // plant id -> what was sent (so this always ends)
  for (;;) {
    const next = Object.entries(readPending(userId)).find(([id, c]) => tried.get(id) !== JSON.stringify(c));
    if (!next) return refused;
    const [plantId, changes] = next;
    tried.set(plantId, JSON.stringify(changes));
    try {
      const needsMerge = NEEDS_MERGE.some(f => f in changes);
      const server = needsMerge ? await plantsRepo.getPlant(plantId) : null;
      if (!needsMerge || server) {
        await plantsRepo.updatePlant(plantId, server ? mergeChanges(server, changes) : changes);
      } // otherwise the plant was deleted on another device: nothing left to update
    } catch (err) {
      if (!(err instanceof plantsRepo.RefusedError)) return refused; // no internet: try again later
      refused = err.message;
    }
    // Remove what was just sent, but keep anything the user changed in the meantime
    const now = readPending(userId);
    const left = Object.entries(now[plantId] ?? {}).filter(([k, v]) =>
      JSON.stringify(v) !== JSON.stringify(changes[k as keyof Changes]) || !(k in changes));
    if (left.length) now[plantId] = Object.fromEntries(left);
    else delete now[plantId];
    writePending(userId, now);
  }
};

let sending: Promise<string | null> | null = null;

/** Send waiting changes, one run at a time. */
export const flushPending = async (userId: string): Promise<string | null> => {
  while (sending) await sending.catch(() => null);
  if (!navigator.onLine || !pendingCount(userId)) return null;
  sending = sendPending(userId).finally(() => { sending = null; });
  return sending;
};

/** On logout: nothing about this person stays on the device. */
export const clearOfflineData = async (userId: string) => {
  localStorage.removeItem(plantsKey(userId));
  localStorage.removeItem(pendingKey(userId));
  localStorage.removeItem(`peave_plan_${userId}`);
  await clearSavedPhotos();
};
