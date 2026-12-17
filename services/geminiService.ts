// Talks to Peave's AI function on Supabase.
// The Gemini key stays on the server; the browser only sends the user's login token.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Plant, ExplorePlant, AiCareTip, AiHealthReport, PlantCareProfile, PlantIdentification } from '../types';

type ImageData = { data: string; mimeType: string };

async function callAi<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('ai', { body: { action, ...payload } });
  if (error) {
    // The function sends a friendly { error: "..." } message; show it to the user if we can.
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      throw new Error(body?.error || 'The AI request failed. Please try again.');
    }
    throw new Error('Could not reach the AI. Check your internet connection and try again.');
  }
  return (data as { data: T }).data;
}

// Only send what the AI needs about a plant (not the photo or full history).
const plantSummary = (plant: Plant) => ({
  name: plant.name,
  lastWatered: plant.lastWatered,
  wateringFrequency: plant.wateringFrequency,
  spot: plant.spot, // where it lives, so advice fits a rooftop vs. indoors
});

export const getPlantCareInfo = (plantName: string) =>
  callAi<PlantCareProfile>('careInfo', { plantName });

/** Peave's main feature: identify a plant from a photo, with its condition and full care profile. */
export const identifyPlant = (image: ImageData) =>
  callAi<PlantIdentification>('identify', { image });

export const getAiCareTip = (plant: Plant, image?: ImageData) =>
  callAi<AiCareTip>('careTip', { plant: plantSummary(plant), image });

export const getAiHealthCheck = (plant: Plant, image: ImageData) =>
  callAi<AiHealthReport>('healthCheck', { plant: plantSummary(plant), image });

export const getPopularPlants = async (): Promise<ExplorePlant[]> => {
  // Remember the list for this session so Explore doesn't spend AI quota on every visit
  const cached = sessionStorage.getItem('peave_popular_plants');
  if (cached) {
    try { return JSON.parse(cached); } catch { /* ignore broken cache */ }
  }
  const list = await callAi<Omit<ExplorePlant, 'imageUrl'>[]>('popular');
  const plants = list.map(p => ({ ...p, imageUrl: '' }));
  sessionStorage.setItem('peave_popular_plants', JSON.stringify(plants));
  return plants;
};

export const searchPlants = async (searchTerm: string): Promise<ExplorePlant[]> => {
  const list = await callAi<Omit<ExplorePlant, 'imageUrl'>[]>('search', { term: searchTerm });
  return list.map(p => ({ ...p, imageUrl: '' }));
};

/**
 * Free plant photo from Wikipedia (no API key, no cost).
 * Returns '' if no photo is found; the UI then shows a placeholder.
 */
const imageCache = new Map<string, string>();

export const getPlantImage = async (plantName: string): Promise<string> => {
  const key = plantName.trim().toLowerCase();
  if (imageCache.has(key)) return imageCache.get(key)!;
  try {
    const title = encodeURIComponent(plantName.trim().replace(/ /g, '_'));
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}?redirect=true`);
    if (!res.ok) throw new Error(`Wikipedia returned ${res.status}`);
    const data = await res.json();
    const url: string = data?.thumbnail?.source || data?.originalimage?.source || '';
    imageCache.set(key, url);
    return url;
  } catch (error) {
    console.warn(`No Wikipedia photo for ${plantName}:`, error);
    imageCache.set(key, '');
    return '';
  }
};
