import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/grenze-gotisch/latin-600.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/base.css';
import './styles/hud.css';
import './styles/windows.css';
import './styles/path.css';

createRoot(document.getElementById('root')!).render(<App />);
