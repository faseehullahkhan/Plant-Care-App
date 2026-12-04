import React from 'react';
import { APP_NAME } from '../config';

// Peave's logo: a leaf shaped like the letter "P" (patta + leaves), with a lighter leaf inside.
// Drawn as SVG so it stays sharp at every size.

interface LogoMarkProps {
  className?: string;
  /** "color" = green on light backgrounds, "light" = cream on dark backgrounds */
  variant?: 'color' | 'light';
}

export const LogoMark: React.FC<LogoMarkProps> = ({ className = 'w-8 h-8', variant = 'color' }) => (
  <svg viewBox="0 0 64 64" className={className} role="img" aria-label={`${APP_NAME} logo`}>
    <path
      fill={variant === 'light' ? '#F5F8F4' : '#2C7A47'}
      fillRule="evenodd"
      d="M10.5 60 V31 C10.5 15 24 4 40 4 C51.5 4 59 10.5 59 20.5 C59 35 47 43 33 44 C26.5 44.5 22.5 47 19 52.5 V60 Z M19 44 C22 38.5 27 35.5 34 34 C44.5 31.5 50.5 24.5 50.5 13.5 C35 14 19 21 19 38 Z"
    />
    <path fill="#8CC69A" d="M22 41.5 C21.5 27.5 31 19 47.5 16.5 C46.5 25.5 41.5 30 32 31.8 C27 32.8 23.6 36.2 22 41.5 Z" />
  </svg>
);

/** Logo mark + "Peave" wordmark side by side */
export const Logo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showName?: boolean }> = ({ size = 'md', showName = true }) => {
  const mark = { sm: 'w-7 h-7', md: 'w-9 h-9', lg: 'w-12 h-12' }[size];
  const text = { sm: 'text-lg', md: 'text-xl', lg: 'text-3xl' }[size];
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark className={mark} />
      {showName && (
        <span className={`${text} font-extrabold tracking-tight text-gray-900 dark:text-gray-100`}>{APP_NAME}</span>
      )}
    </span>
  );
};
