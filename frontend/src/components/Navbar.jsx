import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, ShoppingBag, Sun, UserRound, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../context/CartContext';
import { useTheme } from '../hooks/useTheme';

const links = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/bicicletas', label: 'Bicicletas' },
  { to: '/accesorios', label: 'Accesorios' },
  { to: '/mantenimiento', label: 'Mantenimiento' },
  { to: '/nosotros', label: 'Nosotros' },
  { to: '/contacto', label: 'Contacto' }
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pedaling, setPedaling] = useState(false);
  const [pedalKey, setPedalKey] = useState(0);
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const { user, isAdmin, logout } = useAuth();
  const { itemCount } = useCart();
  const { theme, toggleTheme } = useTheme();
  const displayName = user ? (user.nombre_completo || user.nombre || '').trim().split(/\s+/)[0] : '';
  function closeMenu() { setMenuOpen(false); }

  useEffect(() => {
    if (previousPath.current === pathname) return undefined;
    previousPath.current = pathname;
    setPedaling(true);
    setPedalKey((key) => key + 1);
    const timer = setTimeout(() => setPedaling(false), 900);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <header className="site-header">
      <div className="main-nav page-width">
        <button type="button" className="mobile-menu-button icon-button" onClick={() => setMenuOpen((open) => !open)} aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menuOpen} aria-controls="primary-navigation">{menuOpen ? <X size={21} /> : <Menu size={21} />}</button>
        <Link to="/" className="brand" onClick={closeMenu} aria-label="BikeGo, rueda a tu manera">
          <span className="brand-art" aria-hidden="true">
            <img className="brand-image brand-wordmark" src="/images/bikego-logo.png" alt="" />
            <img key={pedalKey} className={`brand-image brand-rider${pedaling ? ' is-pedaling' : ''}`} src="/images/bikego-logo.png" alt="" />
          </span>
        </Link>
        <nav id="primary-navigation" className={`category-nav ${menuOpen ? 'open' : ''}`} aria-label="Navegación principal">
          {links.map(({ to, label, end }) => <NavLink key={to} to={to} end={end} onClick={closeMenu}>{label}</NavLink>)}
        </nav>
        <div className="nav-actions">
          <button type="button" className="theme-toggle icon-button" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'} title={theme === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}>{theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}</button>
          {user ? <Link className="nav-user" to={isAdmin ? '/admin/articulos' : '/mi-perfil'} title={user.nombre_completo || user.nombre} onClick={closeMenu}>{user.avatar_url ? <img className="nav-avatar" src={user.avatar_url} alt="" referrerPolicy="no-referrer" /> : <UserRound size={19} />}<span>{displayName || (isAdmin ? 'Administrar' : 'Mi cuenta')}</span></Link> : <Link className="nav-user" to="/login" onClick={closeMenu}><UserRound size={19} /><span>Ingresar</span></Link>}
          {user && <button className="nav-logout" onClick={() => { closeMenu(); logout(); }}>Salir</button>}
          <Link to="/carrito" className="cart-link" aria-label={`Carrito, ${itemCount} productos`} onClick={closeMenu}><ShoppingBag size={20} /><span>Carrito</span><b>{itemCount}</b></Link>
        </div>
      </div>
    </header>
  );
}
