// Peave's weather rules for Karachi plant care.
// Shared by the app (imported from here) and the push-reminders server function, so the
// dashboard and the daily notification always give the same advice.
// Pure code only: no imports, no browser or server APIs.

/** Where a plant lives. Unknown (not set) is allowed. */
export type PlantSpot = 'indoor' | 'balcony_shade' | 'balcony_sun' | 'rooftop';

export const SPOT_OPTIONS: { value: PlantSpot; label: string; hint: string }[] = [
  { value: 'indoor', label: 'Indoors', hint: 'Inside the home, near a window' },
  { value: 'balcony_shade', label: 'Balcony, shade', hint: 'Outside, little or no direct sun' },
  { value: 'balcony_sun', label: 'Balcony, sunny', hint: 'Outside, a few hours of direct sun' },
  { value: 'rooftop', label: 'Rooftop / open sun', hint: 'Full sun most of the day' },
];

export const spotLabel = (spot?: PlantSpot | null) => SPOT_OPTIONS.find(o => o.value === spot)?.label ?? 'Not set';

/** One day of weather, summarised from the forecast. Dates are Karachi local dates (YYYY-MM-DD). */
export interface DayWeather {
  date: string;
  maxC: number;
  minC: number;
  rainMm: number;
  humidity: number; // average relative humidity, %
  symbol: string;   // MET Norway symbol code around mid-afternoon, e.g. "clearsky_day", "rain"
}

export const HOT_C = 35;        // hot day: outdoor pots dry out much faster
export const HEATWAVE_C = 40;   // heatwave: protect plants, water in the evening
export const RAIN_MM = 2;       // enough rain that exposed outdoor pots don't need watering

/** Outside, so heat matters. */
export const isOutdoor = (spot?: PlantSpot | null) =>
  spot === 'balcony_shade' || spot === 'balcony_sun' || spot === 'rooftop';

/** Open to the sky, so rain waters it. */
export const isExposed = (spot?: PlantSpot | null) => spot === 'balcony_sun' || spot === 'rooftop';

export const dayFor = (days: DayWeather[] | null | undefined, date: string) =>
  days?.find(d => d.date === date) ?? null;

export type WeatherKind = 'heatwave' | 'hot' | 'rain' | 'humid' | 'mild';

/** Today's headline and one general tip. */
export const weatherAdvice = (day: DayWeather): { kind: WeatherKind; emoji: string; tip: string } => {
  const max = Math.round(day.maxC);
  if (day.maxC >= HEATWAVE_C) {
    return { kind: 'heatwave', emoji: '🔥', tip: `Heatwave (${max}°C). Move delicate pots out of direct sun, water outdoor plants in the evening, and check the soil again tomorrow morning.` };
  }
  if (day.rainMm >= RAIN_MM) {
    return { kind: 'rain', emoji: '🌧️', tip: `Rain expected (about ${Math.round(day.rainMm)} mm). Skip watering rooftop and sunny-balcony pots, and make sure water can drain out of them.` };
  }
  if (day.maxC >= HOT_C) {
    return { kind: 'hot', emoji: '☀️', tip: `Hot day (${max}°C). Outdoor pots dry out fast: water in the early morning or evening, never at midday.` };
  }
  if (day.humidity >= 80) {
    return { kind: 'humid', emoji: '💧', tip: 'Very humid. Water less, keep air moving around leaves, and watch for fungus or white spots.' };
  }
  return { kind: 'mild', emoji: '🌤️', tip: 'Mild weather. Water as usual and check the soil with your finger before watering.' };
};

export interface WateringAdjustment {
  daysLeft: number;  // possibly moved earlier because of heat
  note?: string;     // short reason shown to the user
  skip?: boolean;    // rain will water it
}

/**
 * Adjust one watering task for today's weather.
 * - Rain on an exposed pot that is due (or due tomorrow): it can skip.
 * - Hot day on an outdoor pot due tomorrow: water today instead. In a heatwave this also
 *   applies to plants whose spot isn't set yet (most Karachi plants are on balconies).
 * - Hot day and already due: water in the evening.
 */
export const adjustWatering = (daysLeft: number, spot: PlantSpot | null | undefined, day: DayWeather | null): WateringAdjustment => {
  if (!day) return { daysLeft };
  if (day.rainMm >= RAIN_MM && isExposed(spot) && daysLeft <= 1) {
    return { daysLeft, skip: true, note: 'Rain expected today, you can skip watering' };
  }
  const hotForThisPlant = (day.maxC >= HOT_C && isOutdoor(spot)) || (day.maxC >= HEATWAVE_C && !spot);
  if (hotForThisPlant && daysLeft === 1) {
    return { daysLeft: 0, note: `${Math.round(day.maxC)}°C today: water a day early, in the evening` };
  }
  if (hotForThisPlant && daysLeft <= 0) {
    return { daysLeft, note: 'Hot day: water in the evening, not at midday' };
  }
  return { daysLeft };
};
