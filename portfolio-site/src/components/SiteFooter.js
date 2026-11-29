import React from 'react';
import { useLocation } from 'react-router-dom';
import Icon from './Icon';
import { LINKS, SOURCE_URL } from '../data/links';
import '../styles/SiteFooter.css';

// Every page ends the same way: a clear way to follow the work. The Contact page
// already lists these links in full, so there the footer leaves them out.
function SiteFooter() {
  const { pathname } = useLocation();
  const showLinks = pathname.replace(/\/+$/, '') !== '/contact';
  return (
    <footer className="site-footer on-olive">
      <div className="container site-footer-inner">
        <div className="site-footer-intro">
          <h2 className="site-footer-title">Follow the work</h2>
          <p>
            New experiments land on GitHub first and get written up on Medium. This site's source is{' '}
            <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
              on GitHub
            </a>
            , too.
          </p>
        </div>
        {showLinks && (
          <ul className="site-footer-links">
            {LINKS.map((link) => (
              <li key={link.id}>
                <a
                  href={link.url}
                  target={link.id === 'email' ? undefined : '_blank'}
                  rel={link.id === 'email' ? undefined : 'noopener noreferrer'}
                >
                  <Icon name={link.icon} size={18} />
                  <span>{link.name}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="container">
        <div className="site-footer-base">
          <span>Vincenzo Scotto Di Uccio</span>
          <span>Built with React, OpenAI and Supabase</span>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
