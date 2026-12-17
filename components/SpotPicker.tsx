import React from 'react';
import type { PlantSpot } from '../types';
import { SPOT_OPTIONS } from '../supabase/functions/push-reminders/weatherRules';

interface SpotPickerProps {
  value: PlantSpot | undefined;
  onChange: (spot: PlantSpot | undefined) => void;
  disabled?: boolean;
  compact?: boolean;
}

/** "Where does this plant live?": four big buttons, easy to tap on a phone. Tap again to clear. */
export const SpotPicker: React.FC<SpotPickerProps> = ({ value, onChange, disabled, compact }) => (
  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Where does this plant live?">
    {SPOT_OPTIONS.map(o => {
      const selected = value === o.value;
      return (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={selected}
          disabled={disabled}
          onClick={() => onChange(selected ? undefined : o.value)}
          className={`text-left rounded-lg border px-3 ${compact ? 'py-1.5' : 'py-2'} transition-colors disabled:opacity-60 ${
            selected
              ? 'border-green-600 bg-green-50 dark:bg-green-900/30 ring-1 ring-green-600'
              : 'border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-700'
          }`}
        >
          <span className="block text-sm font-semibold text-gray-800 dark:text-gray-100">{o.label}</span>
          {!compact && <span className="block text-xs text-gray-500 dark:text-gray-400">{o.hint}</span>}
        </button>
      );
    })}
  </div>
);
