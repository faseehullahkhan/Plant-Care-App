import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Cloudflare Pages (sets CF_PAGES by itself) serves Peave from its own address;
// GitHub Pages serves it from /Plant-Care-App/, so built files must point there.
const BASE = process.env.CF_PAGES ? '/' : '/Plant-Care-App/';

/** Lists every built file, so the service worker can save the whole app for offline use. */
const precacheList = (): Plugin => ({
  name: 'peave-precache-list',
  apply: 'build',
  generateBundle(_options, bundle) {
    const files = Object.keys(bundle).filter(f => f.startsWith('assets/'));
    this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(files) });
  },
});

/**
 * Content Security Policy: the browser only runs Peave's own code and only talks to the services
 * listed here, even if something harmful ever got into the page. Add a new service here when
 * Peave starts using one.
 */
const contentSecurityPolicy = (): Plugin => ({
  name: 'peave-csp',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, ctx) {
      const supabase = /SUPABASE_URL = '([^']+)'/.exec(readFileSync(path.resolve(__dirname, 'config.ts'), 'utf8'))![1];
      const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
      const policy = [
        "default-src 'none'",
        `script-src 'self' ${inline.join(' ')}`,
        "style-src 'self' 'unsafe-inline'",
        "font-src 'self'",
        `img-src 'self' data: blob: ${supabase} https://upload.wikimedia.org`,
        `connect-src 'self' data: blob: ${supabase} https://en.wikipedia.org https://overpass-api.de`,
        "manifest-src 'self'",
        "worker-src 'self'",
        "base-uri 'none'",
        "form-action 'self'",
      ].join('; ');
      // First visit: fetch the login page together with the app instead of after it
      const login = Object.keys(ctx.bundle ?? {}).filter(f => /\/(AuthPage|passwordStrength)-[^/]+\.js$/.test(f))
        .map(f => `    <link rel="modulepreload" crossorigin href="${BASE}${f}" />\n`).join('');
      return html
        .replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
        .replace('</head>', `${login}  </head>`);
    },
  },
});

export default defineConfig(({ command }) => {
    return {
      base: command === 'build' ? BASE : '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), precacheList(), contentSecurityPolicy()],
      build: {
        rollupOptions: {
          output: {
            // Libraries rarely change, so an update of Peave doesn't make phones download them again
            manualChunks: { react: ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client'], supabase: ['@supabase/supabase-js'] },
          },
        },
      },
      // No API keys are put into the browser bundle any more.
      // The Gemini key lives in Supabase (Edge Function secret GEMINI_API_KEY).
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
