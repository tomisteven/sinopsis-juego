import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <Logo />
          <p>Entrena tu mente, un nivel a la vez.</p>
        </div>
        <nav className="site-footer__links" aria-label="Enlaces del pie">
          <Link to="/">Inicio</Link>
          <Link to="/rankings">Rankings</Link>
          <Link to="/guia">Guía</Link>
        </nav>
        <p className="site-footer__note">
          Tus récords se guardan solo en este dispositivo. Sin cuentas, sin anuncios y con modo
          offline.
        </p>
      </div>
    </footer>
  );
}
