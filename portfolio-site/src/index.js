import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/geist/wght.css';
import '@fontsource-variable/geist-mono/wght.css';
import './index.css';
import App from './App';

// A note for whoever opens DevTools.
// eslint-disable-next-line no-console
console.log(
  '%cHey, you opened the console.%c\nThis site is open source: https://github.com/vincenzo-scotto001/fantastic-giggle\nWhile you are here, try ↑ ↑ ↓ ↓ ← → ← → B A on any page.',
  'font: 600 14px/1.6 system-ui, sans-serif; color: #3e4a1e; background: #ffde6b; padding: 4px 8px; border-radius: 6px;',
  'font: 13px/1.6 system-ui, sans-serif; color: #4f4720;'
);

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
