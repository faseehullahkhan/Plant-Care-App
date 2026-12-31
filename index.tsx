import React from 'react';
import ReactDOM from 'react-dom/client';
import './fonts.css';
import './index.css';
import App from './App';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { enableSpotlight } from './utils/spotlight';
import { registerServiceWorker } from './utils/push';
import { captureInstallPrompt } from './utils/install';

// After an update, an old page may ask for a file that no longer exists: load the new version
window.addEventListener('vite:preloadError', () => {
  const last = Number(sessionStorage.getItem('peave_reloaded') || 0);
  if (navigator.onLine && Date.now() - last > 60_000) {
    sessionStorage.setItem('peave_reloaded', String(Date.now()));
    window.location.reload();
  }
});

enableSpotlight();
captureInstallPrompt();      // remember Android/desktop's "Install app" offer for our own button
// Installable app, offline use and push notifications. On the very first visit it waits until the
// page is ready, so saving the app for offline doesn't slow down opening it.
if (navigator.serviceWorker?.controller) void registerServiceWorker();
else window.addEventListener('load', () => setTimeout(registerServiceWorker, 1000));

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </React.StrictMode>
);