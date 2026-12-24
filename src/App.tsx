import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Header, BottomNav } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { RankingsPage } from './pages/RankingsPage';
import { GuidePage } from './pages/GuidePage';
import { GamePageRoute } from './pages/GamePage';
import { DuelPage } from './pages/DuelPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // `instant` evita que `scroll-behavior: smooth` anime también los cambios de página.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <div className="app-shell">
      <div className="arcade-backdrop" aria-hidden="true">
        <span className="arcade-blob arcade-blob--1" />
        <span className="arcade-blob arcade-blob--2" />
        <span className="arcade-blob arcade-blob--3" />
        <span className="arcade-blob arcade-blob--4" />
        <span className="arcade-grid" />
        <span className="arcade-ring arcade-ring--one" />
        <span className="arcade-ring arcade-ring--two" />
        <span className="arcade-star arcade-star--1" />
        <span className="arcade-star arcade-star--2" />
        <span className="arcade-star arcade-star--3" />
        <span className="arcade-star arcade-star--4" />
        <span className="arcade-star arcade-star--5" />
      </div>
      <a
        className="skip-link"
        href="#contenido"
        onClick={(event) => {
          event.preventDefault();
          const main = document.getElementById('contenido');
          main?.focus();
          main?.scrollIntoView({ behavior: 'smooth' });
        }}
      >
        Saltar al contenido
      </a>
      <ScrollToTop />
      <Header />
      <main id="contenido" className="app-main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/juego/:slug" element={<GamePageRoute />} />
          <Route path="/duelo" element={<DuelPage />} />
          <Route path="/rankings" element={<RankingsPage />} />
          <Route path="/guia" element={<GuidePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <BottomNav />
    </div>
  );
}
