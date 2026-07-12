import { createRoot } from 'react-dom/client';
import App from './App';
import { AppStateProvider } from './state/AppStateContext';
import './lib/installPrompt';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AppStateProvider>
    <App />
  </AppStateProvider>,
);
