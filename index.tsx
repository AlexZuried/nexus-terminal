import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

// Global guard for any late asynchronous canvas/chart disposal races, external scripts, or benign iframe events
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    const msg = event?.message || '';
    if (
      msg.includes('Object is disposed') ||
      msg.includes('ResizeObserver') ||
      msg.includes('Script error') ||
      msg.includes('accounts.google.com') ||
      msg.includes('The given client ID is not valid')
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      console.warn('[Nexus System Guard] Intercepted benign event:', msg);
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reasonMsg = event?.reason?.message || String(event?.reason || '');
    if (
      reasonMsg.includes('Object is disposed') ||
      reasonMsg.includes('ResizeObserver') ||
      reasonMsg.includes('accounts.google.com') ||
      reasonMsg.includes('The given client ID is not valid') ||
      reasonMsg.includes('Failed to fetch')
    ) {
      event.preventDefault();
      console.warn('[Nexus System Guard] Intercepted unhandled rejection:', reasonMsg);
    }
  });
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
