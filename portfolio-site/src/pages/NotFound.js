import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import SlotMachine from '../components/SlotMachine';
import Icon from '../components/Icon';
import '../styles/NotFound.css';

const DESTINATIONS = [
  { to: '/cv', name: 'CV', line: 'Experience and education, with the résumé to download.' },
  { to: '/projects', name: 'Projects', line: 'What I have built, from StackTrack to Oden.' },
  { to: '/thecouncil', name: 'The Council of Elders', line: 'Ask a question. Seven AI elders debate it and vote.' },
  { to: '/contact', name: 'Contact', line: 'LinkedIn, GitHub, Medium and email.' },
];

// Any URL the site doesn't know lands here: say so plainly, offer the way back,
// and let the elders run a slot machine in the meantime.
function NotFound() {
  const { pathname } = useLocation();
  return (
    <>
      <section className="not-found on-olive">
        <div className="container not-found-grid">
          <div className="not-found-intro">
            <h1 className="display not-found-title">This page doesn&rsquo;t exist.</h1>
            <p className="lede">
              Nothing lives at <code className="not-found-path num">{pathname}</code>. The link may be old or
              mistyped. While you&rsquo;re here, the elders run a slot machine.
            </p>
            <div className="not-found-actions">
              <Link className="btn btn-primary" to="/">
                Back to home
              </Link>
              <Link className="btn btn-outline" to="/thecouncil">
                Meet the Council of Elders
              </Link>
            </div>
          </div>
          <SlotMachine />
        </div>
      </section>

      <section className="section not-found-next" aria-labelledby="not-found-next-title">
        <div className="container">
          <h2 id="not-found-next-title" className="section-title">
            Where to next
          </h2>
          <ul className="destination-list">
            {DESTINATIONS.map((page) => (
              <li key={page.to}>
                <Link className="destination" to={page.to}>
                  <span className="destination-name">
                    {page.name}
                    <Icon name="arrowRight" size={18} />
                  </span>
                  <span className="destination-line">{page.line}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

export default NotFound;
