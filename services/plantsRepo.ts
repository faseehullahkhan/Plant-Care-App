// Saves and loads plants from the Supabase database, and photos from Supabase Storage.
// Row Level Security in the database makes sure each user only ever sees their own plants.
import { supabase, PHOTO_BUCKET } from '../lib/supabase';
import { GrowthEntry, Plant, PlantSpot } from '../types';
import { getSavedPhoto, prunePlantPhotos, savePhoto } from './photoCache';

const SIGNED_URL_SECONDS = 60 * 60 * 24; // photo links last one day, then the app asks for fresh ones

// Shape of a row in the "plants" table
interface PlantRow {
  id: string;
  user_id: string;
  name: string;
  nickname: string | null;
  scientific_name: string | null;
  condition: string | null;
  watering_frequency: number;
  sunlight: string;
  temperature: string;
  placement: string | null;
  companion_plants: string[];
  history: string | null;
  rotate_every_days: number | null;
  repot_every_months: number | null;
  photo_path: string | null;
  notes: string;
  last_watered: string;
  last_rotated: string | null;
  last_repotted: string | null;
  watering_history: string[];
  growth_history: GrowthEntry[];
  created_at: string;
  spot: PlantSpot | null;
}

const rowToPlant = (row: PlantRow, imageUrl = ''): Plant => ({
  id: row.id,
  name: row.name,
  nickname: row.nickname ?? undefined,
  scientificName: row.scientific_name ?? undefined,
  condition: row.condition ?? undefined,
  wateringFrequency: row.watering_frequency,
  sunlight: row.sunlight,
  temperature: row.temperature,
  placement: row.placement ?? undefined,
  companionPlants: row.companion_plants ?? [],
  history: row.history ?? undefined,
  rotateEveryDays: row.rotate_every_days ?? undefined,
  repotEveryMonths: row.repot_every_months ?? undefined,
  photoPath: row.photo_path ?? undefined,
  imageUrl,
  notes: row.notes ?? '',
  lastWatered: row.last_watered,
  lastRotated: row.last_rotated ?? undefined,
  lastRepotted: row.last_repotted ?? undefined,
  wateringHistory: row.watering_history ?? [],
  growthHistory: row.growth_history ?? [],
  addedAt: row.created_at,
  spot: row.spot ?? undefined,
});

// Only the fields that changed are sent to the database
const plantToRow = (p: Partial<Plant>): Partial<PlantRow> => {
  const row: Partial<PlantRow> = {};
  const set = <K extends keyof PlantRow>(key: K, value: PlantRow[K] | undefined) => {
    if (value !== undefined) row[key] = value;
  };
  set('name', p.name);
  if ('nickname' in p) row.nickname = p.nickname ?? null;
  set('scientific_name', p.scientificName);
  set('condition', p.condition);
  set('watering_frequency', p.wateringFrequency !== undefined ? Math.max(1, Math.round(p.wateringFrequency)) : undefined);
  set('sunlight', p.sunlight);
  set('temperature', p.temperature);
  set('placement', p.placement);
  set('companion_plants', p.companionPlants);
  set('history', p.history);
  set('rotate_every_days', p.rotateEveryDays !== undefined ? Math.round(p.rotateEveryDays) : undefined);
  set('repot_every_months', p.repotEveryMonths !== undefined ? Math.round(p.repotEveryMonths) : undefined);
  set('photo_path', p.photoPath);
  set('notes', p.notes);
  set('last_watered', p.lastWatered);
  set('last_rotated', p.lastRotated);
  set('last_repotted', p.lastRepotted);
  set('watering_history', p.wateringHistory);
  set('growth_history', p.growthHistory);
  if ('spot' in p) row.spot = p.spot ?? null;
  return row;
};

const fail = (action: string, error: unknown): never => {
  console.error(`Could not ${action}:`, error);
  throw new Error(`Could not ${action}. Please check your internet connection and try again.`);
};

/** The database understood the request and said no, so sending it again won't help. */
export class RefusedError extends Error {}

const currentUserId = async () => {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Please log in again.');
  return data.user.id;
};

/** Upload a photo into the user's own private folder. Returns the storage path. */
export const uploadPhoto = async (file: Blob, prefix = 'plant'): Promise<string> => {
  const userId = await currentUserId();
  const type = file.type || 'image/jpeg';
  const ext = type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
  const path = `${userId}/${prefix}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, file, { contentType: type, upsert: false });
  if (error) fail('upload the photo', error);
  return path;
};

export const getPhotoUrl = async (path: string): Promise<string> => {
  const saved = await getSavedPhoto(path);
  if (saved) return saved;
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error) {
    console.warn('Could not load photo', error);
    return '';
  }
  void savePhoto(path, data.signedUrl);
  return data.signedUrl;
};

export const loadPlants = async (): Promise<Plant[]> => {
  // Without a valid login the database answers "no plants" instead of an error
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) fail('load your plants', 'no login right now');

  const { data, error } = await supabase.from('plants').select('*').order('created_at', { ascending: true });
  if (error) fail('load your plants', error);
  const rows = (data ?? []) as PlantRow[];

  // Use photos saved on this device; get links for the rest in one request
  const allPaths = rows.map(r => r.photo_path).filter((p): p is string => !!p);
  const urls = new Map<string, string>();
  await Promise.all(allPaths.map(async p => {
    const saved = await getSavedPhoto(p);
    if (saved) urls.set(p, saved);
  }));
  const paths = allPaths.filter(p => !urls.has(p));
  if (paths.length) {
    const { data: signed } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
    signed?.forEach(s => {
      if (!s.path || !s.signedUrl) return;
      urls.set(s.path, s.signedUrl);
      void savePhoto(s.path, s.signedUrl);
    });
  }
  void prunePlantPhotos(allPaths);
  return rows.map(r => rowToPlant(r, r.photo_path ? urls.get(r.photo_path) ?? '' : ''));
};

export const addPlant = async (plant: Omit<Plant, 'id' | 'imageUrl'>, photo?: Blob): Promise<Plant> => {
  const photoPath = photo ? await uploadPhoto(photo) : undefined;
  const { data, error } = await supabase
    .from('plants')
    .insert(plantToRow({ ...plant, photoPath }))
    .select()
    .single();
  if (error) {
    if (photoPath) await supabase.storage.from(PHOTO_BUCKET).remove([photoPath]); // don't leave an orphan photo
    if (error.code === 'P0001') throw new Error(error.message); // plan limit reached (message from the database)
    fail('save the plant', error);
  }
  return rowToPlant(data as PlantRow, photoPath ? await getPhotoUrl(photoPath) : '');
};

/** One plant as it is online now, or null if it was deleted. */
export const getPlant = async (id: string): Promise<Plant | null> => {
  const { data, error } = await supabase.from('plants').select('*').eq('id', id).maybeSingle();
  if (error) fail('load the plant', error);
  return data ? rowToPlant(data as PlantRow) : null;
};

export const updatePlant = async (id: string, changes: Partial<Plant>): Promise<void> => {
  const row = plantToRow(changes);
  if (Object.keys(row).length === 0) return;
  const { error, status } = await supabase.from('plants').update(row).eq('id', id);
  if (!error) return;
  // 4xx = the database refused it. Login (401), timeout (408) and rate limit (429) can work later.
  if (status >= 400 && status < 500 && ![401, 408, 429].includes(status)) {
    console.error('Change refused:', error);
    throw new RefusedError('One of your changes could not be saved, so it was undone.');
  }
  fail('save your change', error);
};

export const deletePlant = async (plant: Plant): Promise<void> => {
  const { error } = await supabase.from('plants').delete().eq('id', plant.id);
  if (error) fail('delete the plant', error);
  if (plant.photoPath) await supabase.storage.from(PHOTO_BUCKET).remove([plant.photoPath]);
};

// ---------- One-time move of plants saved in the browser by the old version ----------

const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

/** If this browser still has plants from the old (offline) version, copy them to the cloud once. */
export const importLocalPlants = async (email: string): Promise<number> => {
  const key = `plants_${email}`;
  const raw = localStorage.getItem(key);
  if (!raw) return 0;

  let localPlants: Plant[] = [];
  try { localPlants = JSON.parse(raw); } catch { return 0; }

  let imported = 0;
  const notImported: Plant[] = [];
  for (const p of localPlants) {
    try {
      const { id: _id, imageUrl, ...rest } = p;
      const photo = imageUrl?.startsWith('data:') ? await dataUrlToBlob(imageUrl) : undefined;
      await addPlant(rest, photo);
      imported++;
    } catch (error) {
      console.warn(`Could not import ${p.name}:`, error);
      notImported.push(p);
    }
  }
  // Keep a backup instead of deleting. Only plants that failed stay in the import list.
  localStorage.setItem(`${key}_imported_backup`, raw);
  if (notImported.length) localStorage.setItem(key, JSON.stringify(notImported));
  else localStorage.removeItem(key);
  return imported;
};
