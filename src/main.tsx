import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { AccessGate } from './ui/AccessGate';
import { repo, syncService } from './services';
import { registerSW } from 'virtual:pwa-register';
import { seedIfEmpty } from './data/seed';
import './ui/styles.css';

// Ask the browser not to clear our local data under storage pressure (scans may be unsynced).
navigator.storage?.persist?.().catch(() => {});
// Service worker: caches the app for offline use and updates it automatically.
registerSW({ immediate: true });

seedIfEmpty(repo).finally(() => {
  syncService.start();
  createRoot(document.getElementById('root')!).render(<StrictMode><AccessGate><App /></AccessGate></StrictMode>);
});
