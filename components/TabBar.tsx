import React from 'react';
import { CompassIcon, HomeIcon, PlusIcon, SparklesIcon, StoreIcon } from './Icons';

type Page = 'dashboard' | 'explore' | 'nurseries' | 'plans' | 'settings';

interface TabBarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  onAddPlant: () => void;
}

const LEFT = [
  { page: 'dashboard', label: 'Garden', Icon: HomeIcon },
  { page: 'explore', label: 'Explore', Icon: CompassIcon },
] as const;
const RIGHT = [
  { page: 'nurseries', label: 'Nurseries', Icon: StoreIcon },
  { page: 'plans', label: 'Plans', Icon: SparklesIcon },
] as const;

/** Phone navigation: everything one thumb-tap away, with "add a plant" in the middle. */
export const TabBar: React.FC<TabBarProps> = ({ currentPage, onNavigate, onAddPlant }) => {
  const tab = ({ page, label, Icon }: (typeof LEFT)[number] | (typeof RIGHT)[number]) => {
    const active = currentPage === page;
    return (
      <button
        key={page}
        onClick={() => onNavigate(page)}
        aria-current={active ? 'page' : undefined}
        className={`flex-1 h-14 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
          active ? 'text-green-700 dark:text-green-400' : 'text-gray-600 dark:text-gray-400'
        }`}
      >
        <span className={`px-3.5 py-0.5 rounded-full transition-colors duration-300 ${active ? 'bg-green-100 dark:bg-green-900/50' : ''}`}>
          <Icon className={`w-6 h-6 ${active ? 'tab-pop' : ''}`} />
        </span>
        {label}
      </button>
    );
  };
  return (
    <nav aria-label="Main" className="sm:hidden fixed inset-x-0 bottom-0 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur border-t border-gray-200 dark:border-slate-700 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center px-1">
        {LEFT.map(tab)}
        <button onClick={onAddPlant} aria-label="Add a plant" className="shrink-0 w-14 h-14 -mt-6 mx-1 rounded-full bg-green-600 text-white shadow-lg flex items-center justify-center">
          <PlusIcon className="w-7 h-7" />
        </button>
        {RIGHT.map(tab)}
      </div>
    </nav>
  );
};
