import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { repo } from './services';
import { seedIfEmpty } from './data/seed';
import './ui/styles.css';

seedIfEmpty(repo).finally(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
});
