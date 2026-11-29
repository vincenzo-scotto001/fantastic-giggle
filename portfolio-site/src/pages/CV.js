import React from 'react';
import Icon from '../components/Icon';
import '../styles/CV.css';

const experiences = [
  {
    id: 1,
    title: 'Associate Director of AI Strategy and Engineering',
    company: 'Venetian Las Vegas',
    time: 'Apr. 2026 – Present',
    description:
      'Here I lead the AI strategy and engineering efforts for the Venetian, with a focus on GenAI implementations across various departments, from marketing to operations.',
  },
  {
    id: 2,
    title: 'Associate Director of Data Science',
    company: 'Publicis Groupe',
    time: 'Apr. 2025 – Apr. 2026',
    description:
      'Here I lead the analytics of LAL, propensity and predictive models. I am also leading the charge on automation and GenAI initiatives.',
  },
  {
    id: 3,
    title: 'Head of Long-term Forecasting',
    company: 'KraftHeinz Company',
    time: 'Aug. 2023 – Apr. 2025',
    description: 'Here our team worked on long term forecasting (4+ months), and GenAI implementations.',
  },
  {
    id: 4,
    title: 'Head of Data Science',
    company: 'Venetian Las Vegas',
    time: 'Feb. 2022 – Aug. 2023',
    description:
      'Here our team successfully delivered the Venetian’s first DS/ML projects, like the ability to measure the worth of patrons or the ability to forecast housekeeper need.',
  },
  {
    id: 5,
    title: 'Lead Data Scientist',
    company: 'DuPont/IFF Nutrition and Biosciences',
    time: 'Jan. 2019 – Feb. 2022',
    description: 'Focused on real-time optimization projects, from pectin optimization to recipe optimization.',
  },
];

const education = [
  { id: 1, school: 'MIT', degree: 'Masters', field: 'Data Science', years: '2020 – 2024' },
  { id: 2, school: 'Temple University', degree: 'Professional Science Masters', field: 'Bioinnovation', years: '2017 – 2018' },
  { id: 3, school: 'Albright College', degree: 'Bachelors of Science', field: 'Biology and Computer Science', years: '2013 – 2017' },
];

function CV() {
  return (
    <div className="cv-page">
      <section className="page-head on-olive">
        <div className="container cv-head">
          <div>
            <h1>Curriculum Vitae</h1>
            <p className="lede">
              Data science and AI leadership across hospitality, advertising, consumer goods and biosciences.
            </p>
          </div>
          <a className="btn btn-primary" href="/VSDU_CV_07_18_2025.pdf" download>
            <Icon name="download" size={18} />
            Download résumé (PDF)
          </a>
        </div>
      </section>

      <section className="section">
        <div className="container cv-body">
          <section aria-labelledby="cv-experience" className="cv-section">
            <h2 id="cv-experience" className="section-title">
              Professional experience
            </h2>
            <ol className="cv-list">
              {experiences.map((experience) => (
                <li key={experience.id} className="cv-item">
                  <p className="cv-when num">{experience.time}</p>
                  <div className="cv-what">
                    <h3>{experience.title}</h3>
                    <p className="cv-org">{experience.company}</p>
                    <p className="cv-description">{experience.description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="cv-education" className="cv-section">
            <h2 id="cv-education" className="section-title">
              Education
            </h2>
            <ol className="cv-list">
              {education.map((edu) => (
                <li key={edu.id} className="cv-item">
                  <p className="cv-when num">{edu.years}</p>
                  <div className="cv-what">
                    <h3>
                      {edu.degree} in {edu.field}
                    </h3>
                    <p className="cv-org">{edu.school}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </section>
    </div>
  );
}

export default CV;
