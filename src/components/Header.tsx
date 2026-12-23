import { useState, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Gamepad2, Home, Swords, Trophy, Volume2, VolumeX } from 'lucide-react';
import { Logo } from './Logo';
import { ProfileModal } from './ProfileModal';
import { setSoundEnabled, useAppState } from '../store/store';
import { playerLevelFromXp } from '../lib/scoring';

function useGoToCatalog() {
  const navigate = useNavigate();
  const location = useLocation();
  return () => {
    if (location.pathname === '/') {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    navigate('/');
    window.setTimeout(() => {
      document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };
}

export function Header() {
  const state = useAppState();
  const [profileOpen, setProfileOpen] = useState(false);
  const closeProfile = useCallback(() => setProfileOpen(false), []);
  const goToCatalog = useGoToCatalog();
  const level = playerLevelFromXp(state.profile.xp);

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Logo />

        <nav className="main-nav" aria-label="Navegación principal">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}>
            Inicio
          </NavLink>
          <button type="button" className="nav-link" onClick={goToCatalog}>
            Juegos
          </button>
          <NavLink
            to="/duelo"
            className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
          >
            Duelo
          </NavLink>
          <NavLink
            to="/rankings"
            className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
          >
            Rankings
          </NavLink>
          <NavLink
            to="/guia"
            className={({ isActive }) => `nav-link ${isActive ? 'is-active' : ''}`}
          >
            Guía
          </NavLink>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setSoundEnabled(!state.settings.sound)}
            aria-label={state.settings.sound ? 'Silenciar sonidos' : 'Activar sonidos'}
            title={state.settings.sound ? 'Silenciar sonidos' : 'Activar sonidos'}
          >
            {state.settings.sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
          </button>

          <button
            type="button"
            className="profile-chip"
            onClick={() => setProfileOpen(true)}
            aria-label="Editar perfil y nombre de jugador"
          >
            <span className="profile-chip__avatar" aria-hidden="true">
              {state.profile.avatar}
            </span>
            <span className="profile-chip__info">
              <span className="profile-chip__name">{state.profile.name}</span>
              <span className="profile-chip__meta">
                Nv. {level.level} · {level.title}
              </span>
              <span className="profile-chip__xp" aria-hidden="true">
                <i style={{ width: `${Math.round(level.progress * 100)}%` }} />
              </span>
            </span>
          </button>
        </div>
      </div>

      <ProfileModal open={profileOpen} onClose={closeProfile} />
    </header>
  );
}

export function BottomNav() {
  const goToCatalog = useGoToCatalog();

  return (
    <nav className="bottom-nav" aria-label="Navegación móvil">
      <NavLink to="/" end className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`}>
        <Home size={20} aria-hidden="true" />
        <span>Inicio</span>
      </NavLink>
      <button type="button" className="bottom-nav__item" onClick={goToCatalog}>
        <Gamepad2 size={20} aria-hidden="true" />
        <span>Juegos</span>
      </button>
      <NavLink
        to="/duelo"
        className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`}
      >
        <Swords size={20} aria-hidden="true" />
        <span>Duelo</span>
      </NavLink>
      <NavLink
        to="/rankings"
        className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`}
      >
        <Trophy size={20} aria-hidden="true" />
        <span>Rankings</span>
      </NavLink>
      <NavLink
        to="/guia"
        className={({ isActive }) => `bottom-nav__item ${isActive ? 'is-active' : ''}`}
      >
        <BookOpen size={20} aria-hidden="true" />
        <span>Guía</span>
      </NavLink>
    </nav>
  );
}
