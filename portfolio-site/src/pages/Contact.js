import React from 'react';
import Icon from '../components/Icon';
import { LINKS } from '../data/links';
import '../styles/Contact.css';

function Contact() {
  return (
    <div className="contact-page">
      <section className="page-head on-olive">
        <div className="container">
          <h1>Contact me</h1>
          <p className="lede">The best ways to reach me, or to follow what I build next.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <ul className="contact-list">
            {LINKS.map((contact) => (
              <li key={contact.id}>
                <a
                  className="contact-row"
                  href={contact.url}
                  target={contact.id === 'email' ? undefined : '_blank'}
                  rel={contact.id === 'email' ? undefined : 'noopener noreferrer'}
                >
                  <span className="contact-icon">
                    <Icon name={contact.icon} size={22} />
                  </span>
                  <span className="contact-text">
                    <strong>{contact.name}</strong>
                    <span>{contact.description}</span>
                  </span>
                  <span className="contact-handle num">{contact.handle}</span>
                  <Icon name="arrowUpRight" size={20} className="contact-arrow" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

export default Contact;
