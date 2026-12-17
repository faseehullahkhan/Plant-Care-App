// Plant pages in Explore. The "plant-page" server function returns a saved page per plant
// (AI-written Karachi care guide + Wikipedia facts), so most visits cost no AI at all.
import { supabase } from '../lib/supabase';
import type { PlantPageData } from '../types';

const pageCache = new Map<string, PlantPageData>();

export const getPlantPage = async (name: string): Promise<PlantPageData> => {
  const key = name.trim().toLowerCase();
  const cached = pageCache.get(key);
  if (cached) return cached;

  const { data, error } = await supabase.functions.invoke('plant-page', { body: { name } });
  if (error) {
    let message = 'This plant page could not be loaded. Please try again.';
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error) message = body.error;
    } catch { /* keep the default message */ }
    throw new Error(message);
  }
  const page = (data as { data: PlantPageData }).data;
  if (page.guide && !page.guideError) pageCache.set(key, page); // keep complete pages for this visit
  return page;
};

/** A live news search for the plant, opened on the news site itself (nothing is copied into Peave). */
export const newsSearchUrl = (name: string) =>
  `https://news.google.com/search?q=${encodeURIComponent(`"${name}" plant`)}&hl=en-PK&gl=PK&ceid=PK:en`;
