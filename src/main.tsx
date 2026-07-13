import { createRoot } from 'react-dom/client';
import { AuthProvider } from './auth/AuthContext';
import { Root } from './Root';
import './lib/installPrompt';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <Root />
  </AuthProvider>,
);
