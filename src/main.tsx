import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import '@fontsource/barlow/400';
import '@fontsource/barlow/500';
import '@fontsource/barlow/600';
import '@fontsource/barlow/700';
import '@fontsource/barlow/800';
import '@fontsource/jersey-15/400';
import '@fontsource/pixelify-sans/500';
import '@fontsource/pixelify-sans/600';
import '@fontsource/pixelify-sans/700';
import './index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
