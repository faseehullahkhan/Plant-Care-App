import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => {
    return {
      // GitHub Pages serves the site from /Plant-Care-App/, so built files must point there.
      base: command === 'build' ? '/Plant-Care-App/' : '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      // No API keys are put into the browser bundle any more.
      // The Gemini key lives in Supabase (Edge Function secret GEMINI_API_KEY).
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
