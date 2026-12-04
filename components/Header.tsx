

import React, { useState } from 'react';
import { useTheme } from '../contexts/ThemeContext';
import { useAuth } from '../contexts/AuthContext';
import { LeafIcon, HomeIcon, CompassIcon, MoonIcon, ThemeSunIcon, UserIcon, LogoutIcon, SettingsIcon, MenuIcon, XIcon, SparklesIcon } from './Icons';
import { User } from '../types';
import { APP_NAME } from '../config';
import { LogoMark } from './Logo';

type Page = 'dashboard' | 'explore' | 'nurseries' | 'plans' | 'settings';

interface HeaderProps {
  onNavigate: (page: Page) => void;
  currentPage: Page;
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

const UserMenu: React.FC<{ user: User, onLogout: () => void, onNavigate: (page: Page) => void }> = ({ user, onLogout, onNavigate }) => {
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

const MobileNavLink: React.FC<{
  onClick: () => void;
  icon: React.ReactNode;
  text: string;
}> = ({ onClick, icon, text }) => (
    <button
      onClick={onClick}
      className="flex items-center gap-4 p-4 text-lg text-gray-700 dark:text-gray-300 hover:bg-green-50 dark:hover:bg-gray-800 w-full rounded-lg"
    >
      {icon}
      <span>{text}</span>
    </button>
);


export const Header: React.FC<HeaderProps> = ({ onNavigate, currentPage }) => {
  const { theme, toggleTheme } = useTheme();
  const { currentUser, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleMobileNav = (page: Page) => {
    onNavigate(page);
    setIsMobileMenuOpen(false);
  };


  return (
    <>
      {/* Floating pill-shaped menu bar */}
      <header className="sticky top-3 z-20 px-3 sm:px-6 lg:px-8 pt-3">
        <div className="max-w-6xl mx-auto rounded-full bg-white/80 dark:bg-slate-800/80 backdrop-blur-lg border border-gray-200/80 dark:border-slate-700 shadow-md px-3 sm:px-4">
          <div className="flex items-center justify-between h-14">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                  <LogoMark className="w-9 h-9" />
                  <h1 className="hidden sm:block text-xl font-extrabold text-gray-900 dark:text-gray-100">
                  {APP_NAME}
                  </h1>
              </div>
              {currentUser && (
                  <div className="hidden sm:flex items-center gap-1 ml-4">
                  <NavLink 
                      onClick={() => onNavigate('dashboard')}
                      isActive={currentPage === 'dashboard'}
                      icon={<HomeIcon className="w-5 h-5" />}
                      text="Dashboard"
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
                      icon={<LeafIcon className="w-5 h-5" />}
                      text="Nurseries"
                  />

                  </div>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                  onClick={toggleTheme}
                  className="p-2 rounded-full text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors duration-300"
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
              {currentUser && <UserMenu user={currentUser} onLogout={logout} onNavigate={onNavigate} />}
              {currentUser && (
                <div className="sm:hidden">
                    <button
                        onClick={() => setIsMobileMenuOpen(true)}
                        className="p-2 rounded-md text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
                        aria-label="Open main menu"
                    >
                        <MenuIcon className="w-6 h-6" />
                    </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
       {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 sm:hidden animate-fade-in" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <div className="fixed inset-0 bg-black/50" onClick={() => setIsMobileMenuOpen(false)}></div>
            
            {/* Panel */}
            <div className="fixed top-0 right-0 bottom-0 w-full max-w-xs bg-white dark:bg-slate-900 shadow-xl p-4 animate-slide-in-right">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-2">
                        <LogoMark className="w-7 h-7" />
                        <h1 className="text-lg font-extrabold text-gray-800 dark:text-gray-100">
                           {APP_NAME}
                        </h1>
                    </div>
                    <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 rounded-full text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-slate-800">
                        <XIcon className="w-6 h-6" />
                    </button>
                </div>
                <nav className="flex flex-col gap-2">
                    <MobileNavLink 
                        onClick={() => handleMobileNav('dashboard')}
                        icon={<HomeIcon className="w-6 h-6" />}
                        text="Dashboard"
                    />
                     <MobileNavLink 
                        onClick={() => handleMobileNav('explore')}
                        icon={<CompassIcon className="w-6 h-6" />}
                        text="Explore"
                    />
                     <MobileNavLink 
                        onClick={() => handleMobileNav('nurseries')}
                        icon={<LeafIcon className="w-6 h-6" />}
                        text="Nurseries"
                    />
                     <MobileNavLink 
                        onClick={() => handleMobileNav('plans')}
                        icon={<SparklesIcon className="w-6 h-6" />}
                        text="Plans"
                    />
                     <MobileNavLink 
                        onClick={() => handleMobileNav('settings')}
                        icon={<SettingsIcon className="w-6 h-6" />}
                        text="Settings"
                    />
                </nav>
            </div>
        </div>
      )}
    </>
  );
};