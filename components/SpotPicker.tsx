import React from 'react';
import type { PlantSpot } from '../types';
import { SPOT_OPTIONS } from '../supabase/functions/push-reminders/weatherRules';
import { CheckIcon, RooftopIcon, ShadeIcon, SunnyBalconyIcon, WindowIcon } from './Icons';

interface SpotPickerProps {
  value: PlantSpot | undefined;
  onChange: (spot: PlantSpot | undefined) => void;
  disabled?: boolean;
  compact?: boolean; // no hints, for the plant's details
}

const LOOK: Record<PlantSpot, { Icon: React.FC<{ className?: string }>; label: string; hint: string; tint: string }> = {
  indoor: { Icon: WindowIcon, label: 'Indoors', hint: 'Near a window', tint: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200' },
  balcony_shade: { Icon: ShadeIcon, label: 'Shaded balcony', hint: 'Little direct sun', tint: 'bg-green-100 text-green-800 dark:bg-green-900/60 dark:text-green-200' },
  balcony_sun: { Icon: SunnyBalconyIcon, label: 'Sunny balcony', hint: 'A few hours of sun', tint: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200' },
  rooftop: { Icon: RooftopIcon, label: 'Rooftop', hint: 'Sun all day', tint: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200' },
};

/** "Where does this plant live?": four picture tiles, easy to tap on a phone. Tap again to clear. */
export const SpotPicker: React.FC<SpotPickerProps> = ({ value, onChange, disabled, compact }) => (
  <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Where does this plant live?">
    {SPOT_OPTIONS.map(o => {
      const selected = value === o.value;
      const { Icon, label, hint, tint } = LOOK[o.value];
      return (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={selected}
          disabled={disabled}
          onClick={() => onChange(selected ? undefined : o.value)}
          className={`relative text-left rounded-[20px] border-2 transition-colors disabled:opacity-60 ${compact ? 'p-3 flex items-center gap-3' : 'p-4 flex flex-col items-start justify-start'} ${
            selected
              ? 'border-green-600 bg-green-50 dark:border-green-400 dark:bg-green-900/40'
              : 'border-gray-200 dark:border-slate-600 bg-gray-50 dark:bg-slate-700/40'
          }`}
        >
          <span className={`shrink-0 rounded-2xl flex items-center justify-center ${tint} ${compact ? 'w-10 h-10' : 'w-12 h-12 mb-3'}`}>
            <Icon className={compact ? 'w-6 h-6' : 'w-7 h-7'} />
          </span>
          <span className="block min-w-0">
            <span className="block text-[15px] leading-tight font-bold text-gray-900 dark:text-gray-100">{label}</span>
            {!compact && <span className="block mt-1 text-[13px] leading-snug text-gray-600 dark:text-gray-400">{hint}</span>}
          </span>
          {selected && !compact && (
            <span className="tab-pop absolute top-3 right-3 w-6 h-6 rounded-full bg-green-600 text-white flex items-center justify-center"><CheckIcon className="w-4 h-4" /></span>
          )}
        </button>
      );
    })}
  </div>
);
