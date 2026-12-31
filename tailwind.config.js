// Peave colour system: Tailwind's grey/green/indigo names are re-mapped to mist green,
// forest green and deep "ink", so every component picks up the Peave look.
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './*.tsx', './{components,contexts,services,utils}/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['Manrope', 'system-ui', 'sans-serif'] },
      borderRadius: { lg: '14px', xl: '20px' },
      colors: {
        // cool mist-green neutrals (not cream)
        gray:  { 50: '#F5F8F4', 100: '#EEF3EC', 200: '#DDE6DA', 300: '#C6D3C3', 400: '#93A592', 500: '#66786A', 600: '#4A5B4E', 700: '#334137', 800: '#1D2A21', 900: '#0E1A13' },
        slate: { 50: '#F5F8F4', 100: '#EEF3EC', 200: '#DDE6DA', 300: '#C6D3C3', 400: '#93A592', 500: '#66786A', 600: '#3A4A3F', 700: '#243229', 800: '#16211A', 900: '#0E1712' },
        // chlorophyll
        green:   { 50: '#ECF9F0', 100: '#D3F2DE', 200: '#A9E5BF', 300: '#75D29A', 400: '#3FBA73', 500: '#1E9E57', 600: '#178A4A', 700: '#126E3C', 800: '#0F5631', 900: '#0B4026' },
        emerald: { 50: '#ECF9F0', 100: '#D3F2DE', 200: '#A9E5BF', 300: '#75D29A', 400: '#3FBA73', 500: '#1E9E57', 600: '#178A4A', 700: '#126E3C', 800: '#0F5631', 900: '#0B4026' },
        lime:    { 200: '#E6F9B8', 300: '#D6F58C', 400: '#C4F05A', 500: '#A9DB34' },
        sun:     { 100: '#FFF1D6', 300: '#FFD27A', 400: '#FFB23F', 500: '#F2961B' },
        // "ink": dark pill buttons
        indigo:  { 100: '#DDE6DA', 300: '#93A592', 400: '#66786A', 500: '#334137', 600: '#0E1A13', 700: '#060D09', 800: '#030604' },
      },
    },
  },
};
