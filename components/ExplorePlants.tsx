import React, { useEffect, useRef, useState } from 'react';
import { ExplorePlant } from '../types';
import { searchPlants, getPlantImage } from '../services/geminiService';
import { POPULAR_PLANTS } from '../services/popularPlants';
import { PlantIllustration } from './PlantIllustration';
import { LoaderIcon, SunIcon, ThermometerIcon, WaterDropIcon, SearchIcon, XIcon } from './Icons';
import { PlantPage } from './PlantPage';

interface ExplorePlantCardProps {
  plant: ExplorePlant;
  onClick: () => void;
}

const ExplorePlantCard: React.FC<ExplorePlantCardProps> = ({ plant, onClick }) => (
  <button 
    onClick={onClick}
    className="bg-white dark:bg-slate-800 rounded-xl shadow-lg overflow-hidden flex flex-col text-left w-full transition-shadow duration-300 hover:shadow-2xl dark:shadow-black/20 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 border border-gray-200 dark:border-slate-700"
  >
    <div className="relative h-48 bg-gray-100 dark:bg-slate-700">
      {plant.imageUrl ? (
        <img src={plant.imageUrl} alt={plant.name} loading="lazy" decoding="async" className="w-full h-full object-cover animate-fade-in" />
      ) : (
        <div className="flex items-end justify-center w-full h-full bg-gradient-to-br from-green-50 to-gray-100 dark:from-slate-700 dark:to-slate-800">
          <PlantIllustration id={plant.name} name={plant.name} className="h-44" />
        </div>
      )}
    </div>
    <div className="p-5">
      <h3 className="text-xl font-bold capitalize truncate text-gray-900 dark:text-white">{plant.name}</h3>
      <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">{plant.description}</p>
    </div>
    <div className="p-5 flex flex-col flex-grow space-y-3 text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-slate-800/50 border-t border-gray-200 dark:border-slate-700">
      <div className="flex items-start gap-3">
        <SunIcon className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-gray-800 dark:text-gray-200 text-sm">Sunlight</h4>
          <span>{plant.sunlight}</span>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <WaterDropIcon className="w-5 h-5 text-cyan-500 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-gray-800 dark:text-gray-200 text-sm">Watering</h4>
          <span>{plant.watering}</span>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <ThermometerIcon className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
        <div>
          <h4 className="font-semibold text-gray-800 dark:text-gray-200 text-sm">Temperature</h4>
          <span>{plant.temperature}</span>
        </div>
      </div>
    </div>
  </button>
);

const ExplorePlantCardSkeleton: React.FC = () => (
  <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg overflow-hidden border border-gray-200 dark:border-slate-700 animate-pulse">
    <div className="h-48 bg-gray-300 dark:bg-slate-700" />
    <div className="p-5">
      <div className="h-6 w-3/4 bg-gray-300 dark:bg-slate-700 rounded mb-3" />
      <div className="h-4 w-full bg-gray-300 dark:bg-slate-700 rounded" />
      <div className="h-4 w-5/6 bg-gray-300 dark:bg-slate-700 rounded mt-2" />
    </div>
    <div className="p-5 bg-gray-50 dark:bg-slate-800/50 border-t border-gray-200 dark:border-slate-700 space-y-4">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="flex items-start gap-3">
          <div className="w-5 h-5 rounded-full bg-gray-300 dark:bg-slate-700 flex-shrink-0 mt-0.5" />
          <div className="w-full space-y-1.5">
            <div className="h-3 w-1/4 bg-gray-300 dark:bg-slate-700 rounded" />
            <div className="h-3 w-1/2 bg-gray-300 dark:bg-slate-700 rounded" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const ExplorePlants: React.FC = () => {
  const [popularPlants, setPopularPlants] = useState<ExplorePlant[]>(POPULAR_PLANTS);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlant, setSelectedPlant] = useState<ExplorePlant | null>(null);

  // A plant page is its own "page": the phone's Back button returns to the list
  const openPlant = (plant: ExplorePlant) => {
    window.history.pushState({ peavePlant: plant.name }, '');
    setSelectedPlant(plant);
  };
  const closePlant = () => {
    if (window.history.state?.peavePlant) window.history.back();
    else setSelectedPlant(null);
  };
  useEffect(() => {
    const onPop = () => setSelectedPlant(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<ExplorePlant[] | null>(null);

  const latestSearch = useRef(0); // ignore answers to an older search

  // Photos come from Wikipedia a moment after the cards
  useEffect(() => {
    POPULAR_PLANTS.forEach(plant => {
      getPlantImage(plant.wiki ?? plant.name).then(imageUrl => {
        if (imageUrl) setPopularPlants(prev => prev.map(p => (p.name === plant.name ? { ...p, imageUrl } : p)));
      });
    });
  }, []);

  const term = searchTerm.trim().toLowerCase();
  // While typing: popular plants that match, at once. "Search" asks the AI for any other plant.
  const matches = term ? popularPlants.filter(p => `${p.name} ${p.description}`.toLowerCase().includes(term)) : popularPlants;

  const changeSearch = (value: string) => {
    latestSearch.current++;
    setSearchTerm(value);
    setSearchResults(null);
    setIsSearching(false);
    setError(null);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!term) return;
    (document.activeElement as HTMLElement | null)?.blur(); // close the phone keyboard
    const search = ++latestSearch.current;
    setIsSearching(true);
    setError(null);
    try {
      const results = await searchPlants(searchTerm.trim());
      if (search !== latestSearch.current) return;
      setSearchResults(results);
      results.forEach(plant => {
        getPlantImage(plant.name).then(imageUrl => {
          if (imageUrl) setSearchResults(prev => prev?.map(p => (p.name === plant.name ? { ...p, imageUrl } : p)) ?? null);
        });
      });
    } catch (err) {
      if (search === latestSearch.current) setError(err instanceof Error ? err.message : 'The search did not work. Please try again.');
    } finally {
      if (search === latestSearch.current) setIsSearching(false);
    }
  };

  const renderContent = () => {
    if (error) {
       return (
        <div className="text-center py-20 px-6 bg-red-50 dark:bg-red-900/20 rounded-xl">
            <h3 className="text-xl font-semibold text-red-700 dark:text-red-300">The search did not work</h3>
            <p className="text-red-600 dark:text-red-400 mt-2">{error}</p>
        </div>
      );
    }
    
    if (isSearching) {
      return (
         <div className="animate-fade-in">
            <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">
              Searching for "{searchTerm}"...
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(6)].map((_, i) => <ExplorePlantCardSkeleton key={i} />)}
            </div>
        </div>
      );
    }
    
    const displayedPlants = searchResults ?? matches;
    const isShowingSearchResults = searchResults !== null;

    if (isShowingSearchResults && displayedPlants.length === 0) {
        return (
          <div className="text-center py-10 px-6 animate-fade-in">
            <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100">No Results for "{searchTerm}"</h3>
            <p className="mt-2 text-gray-600 dark:text-gray-400 max-w-lg mx-auto">
              We couldn't find any plants matching your search. Try a different name or check for typos.
            </p>
             <button
              onClick={() => changeSearch('')}
              className="mt-6 inline-flex items-center gap-2 px-6 py-2 bg-green-600 text-white font-semibold rounded-lg shadow-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 transition-colors"
            >
              Clear Search & View Popular Plants
            </button>
          </div>
        );
    }

    if (displayedPlants.length === 0) {
      return (
        <p className="text-center py-6 text-gray-600 dark:text-gray-400">
          Tap <span className="font-semibold">Search</span> to look for "{searchTerm.trim()}".
        </p>
      );
    }

    // Default view & Search Results
    return (
       <div className="animate-fade-in">
        <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-6">
            {isShowingSearchResults ? 'Search results' : 'Popular in Karachi'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedPlants.map((plant) => (
            <ExplorePlantCard 
              key={plant.name} 
              plant={plant} 
              onClick={() => openPlant(plant)}
            />
          ))}
        </div>
      </div>
    );
  };

  if (selectedPlant) return <PlantPage plant={selectedPlant} onBack={closePlant} />;

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Explore plants</h2>
        <p className="mt-2 text-gray-600 dark:text-gray-400">Care tips for Karachi homes. Search for any plant you like.</p>
      </div>

      <form onSubmit={handleSearch} role="search" className="mb-8 max-w-xl flex gap-2">
        <div className="relative flex-1 min-w-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <SearchIcon className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Search for a plant"
            placeholder="Search for a plant"
            value={searchTerm}
            onChange={(e) => changeSearch(e.target.value)}
            className="block w-full h-12 pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden border border-gray-300 dark:border-slate-600 rounded-lg leading-5 bg-white dark:bg-slate-800 text-gray-900 dark:text-gray-200 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-green-500 focus:border-green-500 sm:text-sm shadow-sm transition-colors"
          />
          {searchTerm && !isSearching && (
            <button
              onClick={() => changeSearch('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center"
              aria-label="Clear search"
            >
              <XIcon className="h-5 w-5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300" />
            </button>
          )}
          {isSearching && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              <LoaderIcon className="w-5 h-5 text-gray-400 animate-spin" />
            </div>
          )}
        </div>
        <button type="submit" disabled={!term || isSearching} className="shrink-0 h-12 px-5 rounded-lg bg-green-600 text-white font-bold hover:bg-green-700 disabled:opacity-50">Search</button>
      </form>

      {renderContent()}

    </div>
  );
};
