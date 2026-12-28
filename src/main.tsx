import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import './fonts/sc.css';
import './fonts/face.css';
import './styles.css';
import App from './App';
import { keepOffline } from './offline';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// 等页面自己的东西都下完再说
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  addEventListener('load', () => setTimeout(() => keepOffline().catch(() => undefined), 2000));
