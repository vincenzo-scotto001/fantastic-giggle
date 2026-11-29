import React from 'react';
import { Link } from 'react-router-dom';
import CenzGPT from '../components/CenzGPT';
import PortraitBoop from '../components/PortraitBoop';
import Icon from '../components/Icon';
import { PROJECTS } from '../data/projects';
import { MEDIUM_URL } from '../data/links';
import '../styles/Home.css';

function Home() {
  return (
    <div className="home">
      <section className="hero on-olive">
        <div className="container hero-grid">
          <div className="hero-intro">
            <PortraitBoop />
            <h1 className="display hero-title">Hi, I'm Vincenzo. I build applications that answer back.</h1>
            <p className="lede">
              Full stack data scientist and Associate Director of AI Strategy &amp; Engineering at the Venetian Las
              Vegas. Masters in Data Science from MIT.
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" to="/thecouncil">
                Meet the Council of Elders
              </Link>
              <a className="btn btn-outline" href={MEDIUM_URL} target="_blank" rel="noopener noreferrer">
                Read on Medium
                <Icon name="arrowUpRight" size={16} />
              </a>
            </div>
          </div>
          <CenzGPT />
        </div>
      </section>

      <section className="section home-projects" aria-labelledby="home-projects-title">
        <div className="container">
          <div className="section-heading">
            <h2 id="home-projects-title" className="section-title">
              Projects
            </h2>
            <Link className="arrow-link" to="/projects">
              All projects
              <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <ul className="project-cards">
            {PROJECTS.map((project) => (
              <li key={project.id}>
                <a className="project-card" href={project.link} target="_blank" rel="noopener noreferrer">
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <span className="project-card-meta">{project.technologies.slice(0, 3).join(' · ')}</span>
                  <span className="project-card-link">
                    {project.linkLabel}
                    <Icon name="arrowUpRight" size={15} />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

export default Home;
