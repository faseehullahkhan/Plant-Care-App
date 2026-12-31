import React, { useEffect, useRef, useState } from 'react';
import { Plant, Reminder } from '../types';
import { PlantIllustration } from './PlantIllustration';
import { PlusIcon, WaterDropIcon } from './Icons';

interface BalconyLedgeProps {
  plants: Plant[];
  reminders: Reminder[];
  textColor: string;
  night: boolean;
  onWater: (plantId: string) => void;
  onOpen: (plant: Plant) => void;
  onAddPlant: () => void;
}

/** True for a moment after this plant gets a newer watering, wherever it was tapped. */
const useJustWatered = (lastWatered: string) => {
  const [pouring, setPouring] = useState(false);
  const before = useRef(lastWatered);
  useEffect(() => {
    const isNewer = new Date(lastWatered).getTime() > new Date(before.current).getTime();
    before.current = lastWatered;
    if (!isNewer) { setPouring(false); return; }
    setPouring(true);
    const timer = setTimeout(() => setPouring(false), 1600);
    return () => clearTimeout(timer);
  }, [lastWatered]);
  return pouring;
};

const LedgePlant: React.FC<{
  plant: Plant; due?: Reminder; onWater: () => void; onOpen: () => void;
}> = ({ plant, due, onWater, onOpen }) => {
  const pouring = useJustWatered(plant.lastWatered);
  const name = plant.nickname || plant.name;
  const thirst = due ? Math.min(1, 0.55 + Math.abs(due.daysLeft) * 0.15) : 0;
  return (
    <button
      onClick={due ? onWater : onOpen}
      aria-label={due ? `${name} is thirsty. Mark as watered` : `${name} is doing fine. Open details`}
      className="ledge-plant relative shrink-0 w-24 sm:w-28 flex flex-col items-center"
    >
      <span className={`h-6 px-2.5 inline-flex items-center gap-1 rounded-full bg-white text-sky-700 text-xs font-bold shadow-sm transition-opacity duration-300 ${due ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
        <WaterDropIcon className="w-3.5 h-3.5" /> Water
      </span>
      <PlantIllustration id={plant.id} name={`${plant.name} ${plant.scientificName ?? ''}`} thirst={thirst} pouring={pouring} className="w-full -mt-1" />
      <span className="ledge-name max-w-full px-1 truncate text-xs leading-[26px] font-bold capitalize text-gray-900">{name}</span>
    </button>
  );
};

/**
 * The user's own plants standing on a Karachi balcony wall (pierced "jaali" blocks).
 * Thirsty plants droop; a tap waters them. Tapping a happy plant opens its details.
 */
export const BalconyLedge: React.FC<BalconyLedgeProps> = ({ plants, reminders, textColor, night, onWater, onOpen, onAddPlant }) => {
  const thirsty = new Map(reminders.filter(r => r.type === 'water' && r.daysLeft <= 0 && !r.skip).map(r => [r.plantId, r]));
  return (
    <div className="relative z-10">
      <div className="ledge-scroll flex items-end gap-1 sm:gap-3 overflow-x-auto px-4 sm:px-10">
        {plants.map(p => (
          <LedgePlant key={p.id} plant={p} due={thirsty.get(p.id)} onWater={() => onWater(p.id)} onOpen={() => onOpen(p)} />
        ))}
        <button onClick={onAddPlant} className="ledge-plant shrink-0 w-24 sm:w-28 flex flex-col items-center" aria-label="Add a plant">
          <svg viewBox="0 0 120 132" className="w-full" aria-hidden="true">
            <path d="M37 96h46l-5 30a5 5 0 0 1-5 4H47a5 5 0 0 1-5-4l-5-30ZM33 88h54v8H33Z" fill="#fff" fillOpacity=".25" stroke={textColor} strokeOpacity=".7" strokeWidth="2" strokeDasharray="5 5" strokeLinejoin="round" />
            <g transform="translate(60 64)" stroke={textColor} strokeWidth="4" strokeLinecap="round"><path d="M-8 0H8M0-8V8" /></g>
          </svg>
          <span className="ledge-name text-xs leading-[26px] font-bold text-gray-900 inline-flex items-center"><PlusIcon className="w-3 h-3" /> Add</span>
        </button>
      </div>
      <div className={`jaali ${night ? 'jaali-night' : ''}`} aria-hidden="true" />
    </div>
  );
};
