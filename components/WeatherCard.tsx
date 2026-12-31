import React from 'react';
import type { DayWeather } from '../services/weatherService';
import { WeatherArt } from './WeatherArt';
import { weatherAdvice } from '../supabase/functions/push-reminders/weatherRules';

interface WeatherCardProps {
  today: DayWeather | null;
  tomorrow: DayWeather | null;
}

const ACCENT: Record<string, string> = {
  heatwave: 'border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30',
  hot: 'border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30',
  rain: 'border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30',
  humid: 'border-teal-200 dark:border-teal-900 bg-teal-50/70 dark:bg-teal-950/30',
  mild: 'border-green-200 dark:border-green-900 bg-green-50/60 dark:bg-green-950/30',
};

/** Karachi weather today, with one plant-care tip. Hidden until the server has a forecast. */
export const WeatherCard: React.FC<WeatherCardProps> = ({ today, tomorrow }) => {
  if (!today) return null;
  const advice = weatherAdvice(today);
  const next = tomorrow ? weatherAdvice(tomorrow) : null;

  return (
    <section className={`mb-6 rounded-xl border p-4 sm:p-5 ${ACCENT[advice.kind]}`}>
      <div className="flex items-start gap-4">
        <WeatherArt kind={advice.kind} className="w-12 h-12 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-bold text-gray-900 dark:text-gray-100">Karachi today</p>
            <p className="text-sm text-gray-700 dark:text-gray-300">
              {Math.round(today.maxC)}° / {Math.round(today.minC)}°C
              {today.rainMm > 0 && <> · {today.rainMm} mm rain</>}
              {today.humidity > 0 && <> · {today.humidity}% humidity</>}
            </p>
          </div>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{advice.tip}</p>
          {tomorrow && next && next.kind !== 'mild' && next.kind !== advice.kind && (
            <p className="mt-1 text-xs text-gray-600 dark:text-gray-400">
              Tomorrow: <WeatherArt kind={next.kind} className="inline w-5 h-5 -mt-1" /> {Math.round(tomorrow.maxC)}°C{tomorrow.rainMm >= 1 ? `, ${tomorrow.rainMm} mm rain` : ''}.
            </p>
          )}
        </div>
      </div>
      <p className="mt-3 text-[11px] text-gray-500 dark:text-gray-400">
        Weather data from{' '}
        <a href="https://www.met.no/en" target="_blank" rel="noopener noreferrer" className="underline">MET Norway</a>
        {' '}(<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY 4.0</a>), summarised by Peave.
      </p>
    </section>
  );
};
