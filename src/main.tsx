import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import '@fontsource-variable/outfit';
import '@fontsource-variable/jetbrains-mono';
import './styles/base.css';
import './styles/layout.css';
import './styles/game.css';
import './styles/numbers.css';
import './styles/maraton.css';
import './styles/crucigrama.css';
import './styles/duelo.css';
import './styles/extra-games.css';
import './styles/casual.css';
import './styles/touch.css';
import './styles/arcade.css';
import App from './App';
import { sfx } from './lib/audio';

// Safari/iPadOS exige crear y reanudar el audio dentro de un gesto del usuario.
if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    sfx.unlock();
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
    window.removeEventListener('keydown', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);

// PWA: cache offline tras la primera carga (solo en producción).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('./sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const worker = registration.active ?? navigator.serviceWorker.controller;
        if (!worker) return;
        // Guarda en la caché del service worker todos los recursos de esta carga
        // (JS, CSS, fuentes, iconos...) para que la app funcione sin conexión.
        const cacheLoadedResources = () => {
          const urls = new Set<string>(
            performance
              .getEntriesByType('resource')
              .map((entry) => entry.name)
              .filter((url) => url.startsWith(window.location.origin)),
          );
          document.querySelectorAll<HTMLScriptElement>('script[src]').forEach((script) => {
            urls.add(new URL(script.src, window.location.href).href);
          });
          document.querySelectorAll<HTMLLinkElement>('link[href]').forEach((link) => {
            if (['stylesheet', 'manifest', 'icon', 'apple-touch-icon'].includes(link.rel)) {
              urls.add(new URL(link.href, window.location.href).href);
            }
          });
          worker.postMessage({ type: 'CACHE_URLS', urls: [...urls] });
        };
        cacheLoadedResources();
        // Las fuentes con `unicode-range` pueden terminar de cargar después del evento load.
        if (document.fonts?.ready) {
          void document.fonts.ready.then(() => {
            if (navigator.onLine) cacheLoadedResources();
          });
        }
      })
      .catch(() => {
        /* Si el navegador bloquea service workers, la app sigue funcionando online. */
      });
  });
}
