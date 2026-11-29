import React, { useEffect } from 'react';
import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';
import NavBar from './NavBar';
import SiteFooter from './components/SiteFooter';
import ChipRain from './components/ChipRain';
import Home from './pages/Home';
import CV from './pages/CV';
import Projects from './pages/Projects';
import Contact from './pages/Contact';
import CouncilOfEldersWithAPI from './pages/Councilofelderswithapi.js';
import NotFound from './pages/NotFound';

const TITLES = {
  '/': 'Vincenzo Scotto Di Uccio',
  '/cv': 'CV · Vincenzo Scotto Di Uccio',
  '/projects': 'Projects · Vincenzo Scotto Di Uccio',
  '/contact': 'Contact · Vincenzo Scotto Di Uccio',
  '/thecouncil': 'The Council of Elders · Vincenzo Scotto Di Uccio',
};
const NOT_FOUND_TITLE = 'Page not found · Vincenzo Scotto Di Uccio';

// New page: start at the top and give the tab a meaningful title.
function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    document.title = TITLES[path] || NOT_FOUND_TITLE;
  }, [pathname]);
  return null;
}

function App() {
  return (
    <Router>
      <RouteEffects />
      <NavBar />
      <main id="main" tabIndex="-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cv" element={<CV />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/thecouncil" element={<CouncilOfEldersWithAPI />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <SiteFooter />
      <ChipRain />
    </Router>
  );
}

export default App;
