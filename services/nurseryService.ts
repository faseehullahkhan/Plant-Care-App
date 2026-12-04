import { Nursery } from '../types';
import { NURSERY_SEARCH_RADIUS_M } from '../config';

// Free map data from OpenStreetMap through the Overpass API (no API key, no cost).
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

/** Distance between two points on Earth in km (haversine formula). */
export const distanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

/** Ask the browser for the user's location. */
export const getCurrentPosition = (): Promise<{ lat: number; lon: number }> =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Your browser does not support location.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      err => reject(new Error(err.code === err.PERMISSION_DENIED
        ? 'Location permission was denied. Allow location in your browser to find nurseries near you.'
        : 'Could not get your location. Please try again.')),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  });

const kindOf = (tags: Record<string, string>) => {
  if (tags.landuse === 'plant_nursery') return 'Plant nursery';
  if (tags.shop === 'garden_centre') return 'Garden centre';
  if (tags.shop === 'florist') return 'Florist';
  return 'Plant shop';
};

const addressOf = (tags: Record<string, string>) => {
  if (tags['addr:full']) return tags['addr:full'];
  const parts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
  return parts.length ? parts.join(', ') : undefined;
};

/** Find plant nurseries, garden centres and florists around a location, nearest first. */
export const findNearbyNurseries = async (lat: number, lon: number, radiusM = NURSERY_SEARCH_RADIUS_M): Promise<Nursery[]> => {
  const query = `
    [out:json][timeout:25];
    (
      nwr["landuse"="plant_nursery"](around:${radiusM},${lat},${lon});
      nwr["shop"="garden_centre"](around:${radiusM},${lat},${lon});
      nwr["shop"="florist"](around:${radiusM},${lat},${lon});
    );
    out center tags;
  `;

  const res = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(query),
  });
  if (!res.ok) {
    throw new Error(res.status === 429 || res.status === 504
      ? 'The free map service is busy. Please try again in a minute.'
      : 'Could not load nurseries right now.');
  }
  const data = await res.json();

  const nurseries: Nursery[] = (data.elements || [])
    .map((el: any): Nursery | null => {
      const tags: Record<string, string> = el.tags || {};
      const pLat = el.lat ?? el.center?.lat;
      const pLon = el.lon ?? el.center?.lon;
      if (pLat == null || pLon == null) return null;
      const kind = kindOf(tags);
      return {
        id: `${el.type}/${el.id}`,
        name: tags.name || tags['name:en'] || tags['name:ur'] || `Unnamed ${kind.toLowerCase()}`,
        lat: pLat,
        lon: pLon,
        distanceKm: distanceKm(lat, lon, pLat, pLon),
        address: addressOf(tags),
        phone: tags.phone || tags['contact:phone'],
        website: tags.website || tags['contact:website'],
        openingHours: tags.opening_hours,
        kind,
      };
    })
    .filter((n: Nursery | null): n is Nursery => n !== null);

  // Nearest first
  return nurseries.sort((a, b) => a.distanceKm - b.distanceKm);
};

/** Free Google Maps directions link (no API key needed). */
export const directionsUrl = (n: Nursery) =>
  `https://www.google.com/maps/dir/?api=1&destination=${n.lat},${n.lon}`;
