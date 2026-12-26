import '@fontsource-variable/vazirmatn/index.css';
import '@fontsource/aref-ruqaa/arabic-700.css';
import '@fontsource/aref-ruqaa/latin-700.css';
import './styles/app.css';
import './styles/phone.css';
import './styles/desk.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startCloud } from './account';
import { App } from './app';
import { keepRate } from './rate';

// Ask the browser not to clear the notebook when disk space runs low.
void navigator.storage?.persist?.();

startCloud();
keepRate();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
