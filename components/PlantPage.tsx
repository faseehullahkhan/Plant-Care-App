import React, { useEffect, useState } from 'react';
import { ExplorePlant, PlantPageData } from '../types';
import { getPlantPage, newsSearchUrl } from '../services/plantPageService';
import {
  LeafIcon, SunIcon, WaterDropIcon, ThermometerIcon, HeartbeatIcon, LoaderIcon,
  WarningIcon, SparklesIcon, TrendingUpIcon, RefreshIcon,
} from './Icons';
import { WeatherArt } from './WeatherArt';

interface PlantPageProps {
  plant: ExplorePlant;
  onBack: () => void;
}

const DIFFICULTY_STYLE: Record<string, string> = {
  easy: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  hard: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
};

const Section: React.FC<{ title: string; icon?: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <section className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-5 sm:p-6">
    <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
      {icon}
      {title}
    </h2>
    {children}
  </section>
);

const Fact: React.FC<{ icon: React.ReactNode; label: string; text?: string; tint: string }> = ({ icon, label, text, tint }) =>
  text ? (
    <div className={`flex items-start gap-3 p-4 rounded-lg ${tint}`}>
      <div className="flex-shrink-0 mt-0.5">{icon}</div>
      <div>
        <p className="font-semibold text-gray-800 dark:text-gray-100">{label}</p>
        <p className="text-sm text-gray-700 dark:text-gray-300">{text}</p>
      </div>
    </div>
  ) : null;

const monthYear = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '';

/** A full page about one plant: overview, facts, Karachi care through the seasons, problems, tips, news. */
export const PlantPage: React.FC<PlantPageProps> = ({ plant, onBack }) => {
  const [page, setPage] = useState<PlantPageData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    getPlantPage(plant.name)
      .then(p => { if (alive) setPage(p); })
      .catch(err => { if (alive) setError(err instanceof Error ? err.message : 'Could not load this plant.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [plant.name, attempt]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }); }, [plant.name]);

  const g = page?.guide && page.guide.isPlant !== false ? page.guide : null;
  const wiki = page?.wiki ?? null;
  const image = plant.imageUrl || wiki?.image || '';
  const difficulty = g?.difficulty?.toLowerCase().trim() ?? '';

  return (
    <article className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <button onClick={onBack} className="inline-flex items-center gap-2 text-sm font-semibold text-green-700 dark:text-green-400 hover:underline">
        <span aria-hidden="true">←</span> Back to Explore
      </button>

      {/* Hero */}
      <header className="overflow-hidden rounded-2xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 shadow-sm">
        <div className="relative h-64 sm:h-80 bg-gray-100 dark:bg-slate-700">
          {image ? (
            <img src={image} alt={plant.name} className="w-full h-full object-cover" />
          ) : (
            <div className="flex items-center justify-center w-full h-full"><LeafIcon className="w-20 h-20 text-gray-300 dark:text-slate-500" /></div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-7 text-white">
            <h1 className="text-3xl sm:text-4xl font-extrabold capitalize">{plant.name}</h1>
            {g?.scientificName && <p className="mt-1 italic text-white/90">{g.scientificName}</p>}
            {g?.otherNames && g.otherNames.length > 0 && (
              <p className="mt-1 text-sm text-white/80">Also called: {g.otherNames.join(', ')}</p>
            )}
          </div>
        </div>
        <div className="p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            {difficulty && (
              <span className={`px-2.5 py-1 rounded-full ${DIFFICULTY_STYLE[difficulty] ?? DIFFICULTY_STYLE.medium}`}>
                {g?.difficulty} to grow in Karachi
              </span>
            )}
            {g?.family && <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300">Family: {g.family}</span>}
            {g?.origin && <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300">From: {g.origin}</span>}
          </div>
          <p className="text-lg text-gray-700 dark:text-gray-300 leading-relaxed">{g?.overview ?? plant.description}</p>
        </div>
      </header>

      {loading && (
        <div className="flex items-center gap-3 p-5 rounded-xl bg-green-50 dark:bg-green-950/40 border border-green-200 dark:border-green-900 text-green-800 dark:text-green-300">
          <LoaderIcon className="w-5 h-5 animate-spin" />
          <span>Preparing this plant's Karachi care guide… the first visit can take a few seconds.</span>
        </div>
      )}

      {error && !loading && (
        <div className="flex flex-wrap items-center gap-3 p-5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300">
          <WarningIcon className="w-5 h-5" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setAttempt(a => a + 1)} className="inline-flex items-center gap-1 text-sm font-semibold underline">
            <RefreshIcon className="w-4 h-4" /> Try again
          </button>
        </div>
      )}

      {page?.notAPlant && (
        <div className="p-5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300">
          We couldn't find a plant called "{plant.name}". Try searching with a different name.
        </div>
      )}

      {page?.guideError && (
        <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300 text-sm">
          <WarningIcon className="w-5 h-5" />
          <span className="flex-1">{page.guideError}</span>
          <button onClick={() => setAttempt(a => a + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* At a glance */}
      <Section title="At a glance">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Fact icon={<SunIcon className="w-6 h-6 text-yellow-500" />} label="Light" text={g?.light ?? plant.sunlight} tint="bg-yellow-50 dark:bg-yellow-900/20" />
          <Fact icon={<WaterDropIcon className="w-6 h-6 text-cyan-500" />} label="Watering" text={g?.watering ?? plant.watering} tint="bg-cyan-50 dark:bg-cyan-900/20" />
          <Fact icon={<ThermometerIcon className="w-6 h-6 text-blue-500" />} label="Temperature" text={plant.temperature} tint="bg-blue-50 dark:bg-blue-900/20" />
          <Fact icon={<HeartbeatIcon className="w-6 h-6 text-rose-500" />} label="Pets and children" text={g?.petSafety} tint="bg-rose-50 dark:bg-rose-900/20" />
        </div>
      </Section>

      {/* Karachi seasons */}
      {g?.seasons && (
        <Section title="Caring for it in Karachi">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { key: 'summer', label: 'Summer', when: 'Mar to Jun', art: 'hot' as const, tint: 'bg-orange-50 dark:bg-orange-900/20' },
              { key: 'monsoon', label: 'Monsoon', when: 'Jul to Sep', art: 'rain' as const, tint: 'bg-sky-50 dark:bg-sky-900/20' },
              { key: 'winter', label: 'Winter', when: 'Dec to Feb', art: 'mild' as const, tint: 'bg-emerald-50 dark:bg-emerald-900/20' },
            ].map(s => {
              const text = g.seasons?.[s.key as 'summer' | 'monsoon' | 'winter'];
              return text ? (
                <div key={s.key} className={`p-4 rounded-lg ${s.tint}`}>
                  <p className="font-semibold text-gray-800 dark:text-gray-100"><WeatherArt kind={s.art} className="inline w-8 h-8 mr-1" /> {s.label} <span className="font-normal text-xs text-gray-500 dark:text-gray-400">({s.when})</span></p>
                  <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{text}</p>
                </div>
              ) : null;
            })}
          </div>
          <div className="mt-4 space-y-3 text-gray-700 dark:text-gray-300">
            {g.soilAndPot && <p><span className="font-semibold text-gray-900 dark:text-gray-100">Soil and pot: </span>{g.soilAndPot}</p>}
            {g.waterQuality && <p><span className="font-semibold text-gray-900 dark:text-gray-100">Karachi water: </span>{g.waterQuality}</p>}
            {g.propagation && <p><span className="font-semibold text-gray-900 dark:text-gray-100">Growing new plants: </span>{g.propagation}</p>}
          </div>
        </Section>
      )}

      {/* Problems */}
      {g?.commonProblems && g.commonProblems.length > 0 && (
        <Section title="Common problems and fixes" icon={<WarningIcon className="w-5 h-5 text-amber-500" />}>
          <div className="divide-y divide-gray-200 dark:divide-slate-700">
            {g.commonProblems.map((p, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0">
                <p className="font-semibold text-gray-900 dark:text-gray-100">{p.problem}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400"><span className="font-medium">Likely cause:</span> {p.cause}</p>
                <p className="text-sm text-gray-700 dark:text-gray-300"><span className="font-medium text-green-700 dark:text-green-400">Fix:</span> {p.fix}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Tips */}
      {g?.tips && g.tips.length > 0 && (
        <Section title="Tips" icon={<SparklesIcon className="w-5 h-5 text-green-600" />}>
          <ol className="list-decimal list-inside space-y-2 text-gray-700 dark:text-gray-300">
            {g.tips.map((t, i) => <li key={i}>{t}</li>)}
          </ol>
        </Section>
      )}

      {/* Facts */}
      {(wiki || (g?.funFacts && g.funFacts.length > 0)) && (
        <Section title="Facts">
          {g?.funFacts && g.funFacts.length > 0 && (
            <ul className="space-y-2 text-gray-700 dark:text-gray-300 mb-4">
              {g.funFacts.map((f, i) => <li key={i} className="flex gap-2"><span aria-hidden="true">🌱</span><span>{f}</span></li>)}
            </ul>
          )}
          {wiki && (
            <blockquote className="border-l-4 border-green-500 pl-4 text-gray-700 dark:text-gray-300">
              <p>{wiki.extract}</p>
              <footer className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                From the Wikipedia article{' '}
                <a href={wiki.url} target="_blank" rel="noopener noreferrer" className="underline">{wiki.title}</a>
                {' '}(text under{' '}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer" className="underline">CC BY-SA 4.0</a>).
              </footer>
            </blockquote>
          )}
        </Section>
      )}

      {/* News */}
      <Section title="Latest news" icon={<TrendingUpIcon className="w-5 h-5 text-green-600" />}>
        <p className="text-gray-700 dark:text-gray-300 mb-4">
          See the newest stories about {plant.name}: research, gardening trends and news from Pakistan and around the world.
        </p>
        <a
          href={newsSearchUrl(plant.name)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-green-600 text-white font-semibold hover:bg-green-700"
        >
          Open latest {plant.name} news <span aria-hidden="true">↗</span>
        </a>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Opens Google News in a new tab.</p>
      </Section>

      <footer className="text-xs text-gray-500 dark:text-gray-400 pb-4">
        {g && <>The care guide was written by AI for Karachi conditions{page?.guideUpdatedAt ? ` (${monthYear(page.guideUpdatedAt)})` : ''}. Always double-check pet safety with a vet or nursery. </>}
        {image && <>Photo from <a href={wiki?.url ?? 'https://commons.wikimedia.org'} target="_blank" rel="noopener noreferrer" className="underline">Wikipedia / Wikimedia Commons</a>.</>}
      </footer>
    </article>
  );
};
