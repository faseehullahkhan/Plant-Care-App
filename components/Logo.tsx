import React, { useId } from 'react';
import { APP_NAME } from '../config';

// Peave's logo, the "Ribbon P": a bold rounded P (same weight and feel as the Bricolage Grotesque
// headings) with a fresh leaf growing inside its bowl. Drawn as SVG so it stays sharp at every size.
// The same shapes are used for the favicon and app icons in /public.

interface LogoMarkProps {
  className?: string;
  /**
   * "auto"  = deep green P on light screens, mint P in dark mode (default)
   * "color" = always the deep green P (for light cards, even in dark mode)
   * "light" = always the mint P (for dark backgrounds)
   */
  variant?: 'auto' | 'color' | 'light';
}

const INK = { color: '#123D27', light: '#E8F5E1' };

export const LogoMark: React.FC<LogoMarkProps> = ({ className = 'w-8 h-8', variant = 'auto' }) => {
  // Unique gradient id per logo, so several logos on one page (or a hidden one) never clash
  const gradientId = `peave-leaf-${useId().replace(/:/g, '')}`;
  const inkClass = variant === 'auto' ? 'text-[#123D27] dark:text-[#E8F5E1]' : '';
  const stroke = variant === 'auto' ? 'currentColor' : INK[variant];

  return (
    <svg viewBox="0 0 64 64" className={`${className} ${inkClass}`} role="img" aria-label={`${APP_NAME} logo`}>
      <defs>
        <linearGradient id={gradientId} x1="27" y1="40" x2="50" y2="16" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1F9254" />
          <stop offset="1" stopColor="#A5E36B" />
        </linearGradient>
      </defs>
      {/* the leaf */}
      <path d="M27.5 39.6 C27.5 26.5 35.8 18.3 49.5 17.2 C49 30.8 40.4 39 27.5 39.6 Z" fill={`url(#${gradientId})`} />
      <path d="M31.5 35.6 C36 30.6 40.5 26 45.2 21.6" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity="0.55" />
      {/* the P */}
      <path
        d="M17 57 V27 C17 15.5 25.5 7.5 36.5 7.5 C47 7.5 53.5 14.8 53.5 23.5 C53.5 33.2 45.8 39.8 35.5 39.8 H27.5"
        stroke={stroke}
        strokeWidth="10"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
};

/** Logo mark + "Peave" wordmark side by side */
export const Logo: React.FC<{ size?: 'sm' | 'md' | 'lg'; showName?: boolean }> = ({ size = 'md', showName = true }) => {
  const mark = { sm: 'w-7 h-7', md: 'w-9 h-9', lg: 'w-12 h-12' }[size];
  const text = { sm: 'text-lg', md: 'text-xl', lg: 'text-3xl' }[size];
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark className={mark} />
      {showName && (
        <span className={`font-display ${text} font-extrabold tracking-tight text-gray-900 dark:text-gray-100`}>{APP_NAME}</span>
      )}
    </span>
  );
};
