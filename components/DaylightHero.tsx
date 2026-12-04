import React, { useEffect, useState } from 'react';
import { Reminder } from '../types';

// Peave's signature: the dashboard opens with the sky as it is right now.
// Plants live by light, so the hero shows the real time of day: dawn, day, golden hour or night,
// with the sun (or moon) where it would actually be.

type Phase = 'dawn' | 'day' | 'golden' | 'night';

export const phaseFor = (h: number): Phase => {
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 16) return 'day';
  if (h >= 16 && h < 19) return 'golden';
  return 'night';
};

export const SKY: Record<Phase, { bg: string; orb: string; glow: string; text: string; sub: string }> = {
  dawn: {
    bg: 'linear-gradient(160deg, #FFE2B0 0%, #F7C9A0 35%, #CFE6C9 75%, #A9DDB8 100%)',
    orb: '#FFD27A', glow: 'rgba(255, 178, 63, .55)', text: '#0E1A13', sub: '#334137', 
  },
  day: {
    bg: 'linear-gradient(160deg, #E6F9B8 0%, #B9EBC6 40%, #7FD39C 75%, #3FBA73 100%)',
    orb: '#FFF4C2', glow: 'rgba(255, 236, 150, .75)', text: '#0E1A13', sub: '#1D2A21', 
  },
  golden: {
    bg: 'linear-gradient(160deg, #FFB23F 0%, #F59A57 30%, #B98A5E 55%, #3E7A57 100%)',
    orb: '#FFE3A1', glow: 'rgba(255, 178, 63, .7)', text: '#0E1A13', sub: '#1D2A21', 
  },
  night: {
    bg: 'linear-gradient(160deg, #0B2418 0%, #0E1A13 45%, #12301F 100%)',
    orb: '#E8F3E3', glow: 'rgba(196, 240, 90, .28)', text: '#F5F8F4', sub: '#C6D3C3', 
  },
};

interface DaylightHeroProps {
  firstName: string;
  plantCount: number;
  reminders: Reminder[];
  onAddPlant: () => void;
}

export const DaylightHero: React.FC<DaylightHeroProps> = ({ firstName, plantCount, reminders, onAddPlant }) => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const hour = now.getHours() + now.getMinutes() / 60;
  const phase = phaseFor(now.getHours());
  const sky = SKY[phase];

  // Sun travels left→right from 6:00 to 19:00 along an arc; the moon does the same through the night.
  const isNight = phase === 'night';
  const progress = isNight
    ? ((hour >= 19 ? hour - 19 : hour + 5) / 10)
    : Math.min(1, Math.max(0, (hour - 6) / 13));
  // The arc lives in the right half so it never covers the greeting.
  const orbX = 50 + progress * 42;                      // % from left
  const orbY = 80 - Math.sin(progress * Math.PI) * 58;  // % from top (arc)

  const h = now.getHours();
  const greeting = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 22 ? 'Good evening' : 'Good night';

  const dueToday = reminders.filter(r => r.daysLeft <= 0);
  const thirsty = dueToday.filter(r => r.type === 'water').length;

  let status: string;
  if (plantCount === 0) status = 'Add your first plant and Peave will start looking after it with you.';
  else if (dueToday.length === 0) status = `All ${plantCount} of your plants are looked after today. Nothing to do but enjoy them.`;
  else if (thirsty > 0) status = `${thirsty} ${thirsty === 1 ? 'plant is' : 'plants are'} thirsty today${dueToday.length > thirsty ? `, plus ${dueToday.length - thirsty} more ${dueToday.length - thirsty === 1 ? 'task' : 'tasks'}` : ''}.`;
  else status = `${dueToday.length} care ${dueToday.length === 1 ? 'task is' : 'tasks are'} waiting for you today.`;

  const timeLabel = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <section
      className="relative overflow-hidden rounded-[32px] mb-8 min-h-[260px] sm:min-h-[300px] border border-black/5"
      style={{ background: sky.bg }}
      aria-label="Today in your garden"
    >
      {/* Sun / moon */}
      <div
        className="sun-orb absolute w-56 h-56 sm:w-72 sm:h-72 rounded-full pointer-events-none"
        style={{
          left: `${orbX}%`, top: `${orbY}%`,
          // a soft disc of light: bright core, coloured body, glow that fades to nothing (no hard edge)
          background: `radial-gradient(circle, #FFFFFF 0%, #FFFFFF 9%, ${sky.orb} 17%, ${sky.glow} 30%, transparent 68%)`,
        }}
        aria-hidden="true"
      />
      {/* Stars at night */}
      {isNight && (
        <div className="absolute inset-0 opacity-70" aria-hidden="true"
          style={{ backgroundImage: 'radial-gradient(1.5px 1.5px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 20%, #fff, transparent), radial-gradient(1.5px 1.5px at 85% 55%, #fff, transparent), radial-gradient(1px 1px at 40% 15%, #fff, transparent), radial-gradient(1px 1px at 60% 65%, #fff, transparent)' }} />
      )}
      {/* Soft drifting haze */}
      <div className={`clouds absolute -bottom-10 left-0 w-[200%] h-40 ${isNight ? 'opacity-10' : 'opacity-40'}`} aria-hidden="true"
        style={{ background: 'radial-gradient(60% 60% at 25% 60%, rgba(255,255,255,.7), transparent 70%), radial-gradient(50% 60% at 75% 70%, rgba(255,255,255,.5), transparent 70%)' }} />
      {/* Foreground leaves silhouette */}
      <svg className="absolute bottom-0 right-0 w-64 sm:w-96 opacity-25" viewBox="0 0 400 200" aria-hidden="true">
        <path d="M400 200 V40 C340 50 300 110 290 200 Z" fill={isNight ? '#3FBA73' : '#0F5631'} />
        <path d="M330 200 C300 120 250 80 170 70 C190 140 250 190 330 200 Z" fill={isNight ? '#1E9E57' : '#126E3C'} />
        <path d="M250 200 C240 160 210 130 160 120 C170 165 200 195 250 200 Z" fill={isNight ? '#178A4A' : '#178A4A'} />
      </svg>

      <div className="relative z-10 p-6 sm:p-10 max-w-2xl">
        <p className="text-sm font-semibold" style={{ color: sky.sub }}>{timeLabel}</p>
        <h1 className="mt-2 text-4xl sm:text-6xl font-extrabold leading-[0.95]" style={{ color: sky.text }}>
          {greeting},<br />{firstName}.
        </h1>
        <p className="mt-4 text-base sm:text-lg max-w-md" style={{ color: sky.sub }}>{status}</p>
        <button
          onClick={onAddPlant}
          className={`mt-6 h-12 px-6 rounded-full font-bold shadow-lg transition-transform hover:-translate-y-0.5 ${
            isNight ? 'bg-lime-400 text-gray-900 hover:bg-lime-300' : 'bg-indigo-600 text-[#F5F8F4]'
          }`}
        >
          Add a plant
        </button>
      </div>
    </section>
  );
};
