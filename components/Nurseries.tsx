import React, { useState } from 'react';
import { Nursery } from '../types';
import { findNearbyNurseries, getCurrentPosition, directionsUrl } from '../services/nurseryService';
import { LoaderIcon, LeafIcon, CompassIcon, ClockIcon } from './Icons';
import { NURSERY_SEARCH_RADIUS_M } from '../config';

export const Nurseries: React.FC = () => {
  const [nurseries, setNurseries] = useState<Nursery[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { lat, lon } = await getCurrentPosition();
      setNurseries(await findNearbyNurseries(lat, lon));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const radiusKm = NURSERY_SEARCH_RADIUS_M / 1000;

  return (
    <div className="animate-fade-in max-w-3xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl sm:text-4xl font-bold text-gray-800 dark:text-gray-100 tracking-tight">Nurseries near you</h2>
        <p className="mt-3 text-gray-600 dark:text-gray-400">
          Find plant nurseries, garden centres and flower shops within {radiusKm} km, then get directions.
        </p>
        <button
          onClick={search}
          disabled={isLoading}
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white font-semibold rounded-lg shadow hover:bg-green-700 disabled:opacity-60"
        >
          {isLoading ? <LoaderIcon className="w-5 h-5 animate-spin" /> : <CompassIcon className="w-5 h-5" />}
          {isLoading ? 'Searching…' : nurseries ? 'Search again' : 'Use my location'}
        </button>
        <p className="mt-2 text-xs text-gray-500">Your location is only used for this search and is not saved.</p>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 text-sm text-center">{error}</div>
      )}

      {nurseries && nurseries.length === 0 && !error && (
        <div className="text-center p-6 rounded-lg bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700">
          <p className="text-gray-700 dark:text-gray-300">No nurseries found on the free map within {radiusKm} km.</p>
          <a
            href="https://www.google.com/maps/search/plant+nursery+near+me"
            target="_blank" rel="noopener noreferrer"
            className="inline-block mt-3 text-green-700 dark:text-green-400 font-semibold underline"
          >
            Search on Google Maps instead
          </a>
        </div>
      )}

      {nurseries && nurseries.length > 0 && (
        <>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">{nurseries.length} places found, nearest first</p>
          <ul className="space-y-3">
            {nurseries.map(n => (
              <li key={n.id} className="bg-white dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-full bg-green-100 dark:bg-green-900/40 shrink-0">
                    <LeafIcon className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800 dark:text-gray-100">{n.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{n.kind} · {n.distanceKm.toFixed(1)} km away</p>
                    {n.address && <p className="text-sm text-gray-600 dark:text-gray-400">{n.address}</p>}
                    {n.openingHours && <p className="text-xs text-gray-500 flex items-center gap-1 mt-1"><ClockIcon className="w-3.5 h-3.5" /> {n.openingHours}</p>}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  {n.phone && (
                    <a href={`tel:${n.phone}`} className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700">
                      Call
                    </a>
                  )}
                  <a
                    href={directionsUrl(n)}
                    target="_blank" rel="noopener noreferrer"
                    className="px-3 py-2 text-sm rounded-lg bg-green-600 text-white hover:bg-green-700"
                  >
                    Directions
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-xs text-center text-gray-500">
            Map data © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>.
            Missing a nursery? Anyone can add it on openstreetmap.org.
          </p>
        </>
      )}
    </div>
  );
};
