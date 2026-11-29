import React from 'react';
import Icon from '../components/Icon';
import { PROJECTS } from '../data/projects';
import '../styles/Projects.css';

function Projects() {
  return (
    <div className="projects-page">
      <section className="page-head on-olive">
        <div className="container">
          <h1>Personal projects</h1>
          <p className="lede">Things I've built outside work, from a poker tracker to a front-door security system.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <ol className="project-list">
            {PROJECTS.map((project) => (
              <li key={project.id} className="project-row">
                <div className="project-row-main">
                  <h2>{project.title}</h2>
                  {project.subtitle && <p className="project-row-subtitle">{project.subtitle}</p>}
                  <p className="project-row-description">{project.description}</p>
                </div>
                <div className="project-row-tech">
                  <h3 className="visually-hidden">Technologies</h3>
                  <ul>
                    {project.technologies.map((tech) => (
                      <li key={tech}>{tech}</li>
                    ))}
                  </ul>
                </div>
                <a className="btn btn-outline project-row-link" href={project.link} target="_blank" rel="noopener noreferrer">
                  {project.linkLabel}
                  <Icon name="arrowUpRight" size={16} />
                </a>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}

export default Projects;
