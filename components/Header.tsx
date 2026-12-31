

import React, { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { CompassIcon, HomeIcon, LogoutIcon, MoonIcon, SettingsIcon, StoreIcon, ThemeSunIcon, WalletIcon } from './Icons';
import { Page, User } from '../types';
import { APP_NAME, APP_TAGLINE } from '../config';
import { LogoMark } from './Logo';
import { MusicButton } from './MusicButton';
import { WeatherArt } from './WeatherArt';
import { weatherAdvice, type DayWeather } from '../supabase/functions/push-reminders/weatherRules';


interface HeaderProps {
  onNavigate: (page: Page) => void;
  currentPage: Page;
  today: DayWeather | null;
  waitingPayments: number | null; // null = not the owner
}

const NavLink: React.FC<{
  onClick: () => void;
  isActive: boolean;
  icon: React.ReactNode;
  text: string;
}> = ({ onClick, isActive, icon, text }) => {
  const activeClasses = 'bg-gray-100 dark:bg-slate-700 text-gray-900 dark:text-white';
  const inactiveClasses = 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white';
  
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-sm font-semibold transition-colors duration-200 ${isActive ? activeClasses : inactiveClasses}`}
    >
      {icon}
      {text}
    </button>
  );
};

const UserMenu: React.FC<{ user: User, onLogout: () => void, onNavigate: (page: Page) => void, waitingPayments: number | null }> = ({ user, onLogout, onNavigate, waitingPayments }) => {
    const [isOpen, setIsOpen] = useState(false);
    const userInitial = user.name.charAt(0).toUpperCase();

    const handleLogout = () => {
        onLogout();
    };

    const handleNavigate = (page: Page) => {
        onNavigate(page);
        setIsOpen(false);
    };

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                aria-label="Your account"
                aria-expanded={isOpen}
                className="w-10 h-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold text-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 focus:ring-offset-gray-100 dark:focus:ring-offset-gray-900"
            >
                {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt="User Avatar" className="w-full h-full rounded-full object-cover" />
                ) : (
                    userInitial
                )}
            </button>
            {isOpen && (
                <div 
                    className="origin-top-right absolute right-0 mt-2 w-56 rounded-md shadow-lg py-1 bg-white dark:bg-slate-800 ring-1 ring-black dark:ring-slate-700 ring-opacity-5 focus:outline-none animate-fade-in"
                    role="menu"
                    aria-orientation="vertical"
                >
                    <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-700">
                        <p className="text-sm text-gray-600 dark:text-gray-400">Signed in as</p>
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-200 truncate">{user.name}</p>
                    </div>
                    <div className="py-1" role="none">
                         {waitingPayments !== null && (
                         <button
                            onClick={() => handleNavigate('payments')}
                            className="w-full text-left flex items-center gap-3 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700"
                            role="menuitem"
                        >
                            <WalletIcon className="w-5 h-5" />
                            <span>Payments{waitingPayments > 0 ? ` (${waitingPayments} to check)` : ''}</span>
                        </button>
                         )}
                         <button
                            onClick={() => handleNavigate('settings')}
                            className="w-full text-left flex items-center gap-3 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700"
                            role="menuitem"
                        >
                            <SettingsIcon className="w-5 h-5" />
                            <span>Profile Settings</span>
                        </button>
                        <button
                            onClick={handleLogout}
                            className="w-full text-left flex items-center gap-3 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700"
                            role="menuitem"
                        >
                            <LogoutIcon className="w-5 h-5" />
                            <span>Logout</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export const Header: React.FC<HeaderProps> = ({ onNavigate, currentPage, today, waitingPayments }) => {
  const { theme, toggleTheme } = useTheme();
  const { currentUser, logout } = useAuth();

  return (
    <>
      {/* Floating pill-shaped menu bar */}
      <header className="sticky top-3 z-20 px-3 sm:px-6 lg:px-8 pt-3">
        <div className="max-w-6xl mx-auto rounded-full bg-white/95 dark:bg-slate-800/95 sm:bg-white/80 sm:dark:bg-slate-800/80 sm:backdrop-blur-lg border border-gray-200/80 dark:border-slate-700 shadow-md px-3 sm:px-4">
          <div className="flex items-center justify-between h-16 sm:h-14">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                  <LogoMark className="w-9 h-9" />
                  <div>
                    <h1 className="text-lg sm:text-xl leading-none font-extrabold text-gray-900 dark:text-gray-100">{APP_NAME}</h1>
                    <p className="sm:hidden mt-1 flex items-center gap-1 text-xs leading-none text-gray-600 dark:text-gray-400">
                      {today
                        ? <><WeatherArt kind={weatherAdvice(today).kind} className="w-4 h-4 -my-1" /> {Math.round(today.maxC)}°C in Karachi</>
                        : APP_TAGLINE}
                    </p>
                  </div>
              </div>
              {currentUser && (
                  <div className="hidden sm:flex items-center gap-1 ml-4">
                  <NavLink 
                      onClick={() => onNavigate('dashboard')}
                      isActive={currentPage === 'dashboard'}
                      icon={<HomeIcon className="w-5 h-5" />}
                      text="Garden"
                  />
                  <NavLink 
                      onClick={() => onNavigate('explore')}
                      isActive={currentPage === 'explore'}
                      icon={<CompassIcon className="w-5 h-5" />}
                      text="Explore"
                  />
                  <NavLink 
                      onClick={() => onNavigate('nurseries')}
                      isActive={currentPage === 'nurseries'}
                      icon={<StoreIcon className="w-5 h-5" />}
                      text="Nurseries"
                  />

                  </div>
              )}
            </div>
            <div className="flex items-center gap-1 sm:gap-2">
              {currentUser && <MusicButton />}
              <button
                  onClick={toggleTheme}
                  className="p-2 mr-1 rounded-full text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors duration-300"
                  aria-label="Toggle theme"
              >
                  {theme === 'light' ? <MoonIcon className="w-6 h-6" /> : <ThemeSunIcon className="w-6 h-6" />}
              </button>
              {currentUser && (
                <button
                  onClick={() => onNavigate('plans')}
                  className="hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-full bg-indigo-600 text-[#F5F8F4] text-sm font-bold shadow-md hover:bg-indigo-700 transition-colors"
                >
                  {currentPage === 'plans' ? 'Plans' : 'Upgrade'}
                </button>
              )}
              {currentUser && <UserMenu user={currentUser} onLogout={logout} onNavigate={onNavigate} waitingPayments={waitingPayments} />}
            </div>
          </div>
        </div>
      </header>
    </>
  );
};