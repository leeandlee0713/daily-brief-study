import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'pretendard/dist/web/variable/pretendardvariable.css';
import './styles/app.css';
import './styles/desk.css';
import './styles/english.css';
import App from './App';

// One-time reload guard on stale chunk load after fresh GitHub Pages deploy
window.addEventListener('vite:preloadError', () => {
  const key = 'dbs:chunk-reloaded';
  if (!sessionStorage.getItem(key)) {
    sessionStorage.setItem(key, '1');
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
