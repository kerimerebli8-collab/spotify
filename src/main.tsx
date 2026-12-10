import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { SplashScreen } from './components/SplashScreen';

createRoot(document.getElementById('root')!).render(
  <SplashScreen>
    <App />
  </SplashScreen>
);
