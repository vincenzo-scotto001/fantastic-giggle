import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Icon from './components/Icon';
import './styles/NavBar.css';

// `end`: only an exact match is current, so a dead link like /projects/old-link
// (the 404 page) doesn't light up Projects.
const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/cv', label: 'CV', end: true },
  { to: '/projects', label: 'Projects', end: true },
  { to: '/thecouncil', label: 'The Council', end: true },
  { to: '/contact', label: 'Contact', end: true },
];

function NavBar() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile menu whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="site-header on-olive">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="container site-header-inner">
        <Link to="/" className="brand">
          <img src="/images/vincenzo-72.jpg" alt="" width="34" height="34" />
          <span>Vincenzo Scotto Di Uccio</span>
        </Link>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={open}
          aria-controls="site-nav"
          onClick={() => setOpen((value) => !value)}
        >
          <Icon name={open ? 'close' : 'menu'} size={22} />
          <span className="visually-hidden">Menu</span>
        </button>

        <nav id="site-nav" aria-label="Main" className={`site-nav${open ? ' is-open' : ''}`}>
          <ul>
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink to={link.to} end={link.end}>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export default NavBar;
