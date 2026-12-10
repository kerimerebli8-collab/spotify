import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AethronStudioSplash } from './components/AethronStudioSplash';

createRoot(document.getElementById('root')!).render(
  <AethronStudioSplash>
    <App />
  </AethronStudioSplash>
);
