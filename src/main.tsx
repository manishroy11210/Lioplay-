import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Sync canonical and OpenGraph URL dynamically to whichever domain Lio Play is published on.
if (typeof window !== 'undefined') {
  const currentUrl = `${window.location.origin}${window.location.pathname}`;
  const setMeta = (selector: string, attr: string, value: string, createEl: () => HTMLElement) => {
    let el = document.head.querySelector(selector);
    if (!el) {
      el = createEl();
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };

  setMeta('link[rel="canonical"]', 'href', currentUrl, () => {
    const link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    return link;
  });

  setMeta('meta[property="og:url"]', 'content', currentUrl, () => {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'og:url');
    return meta;
  });
}

createRoot(document.getElementById('root')!).render(<App />);
