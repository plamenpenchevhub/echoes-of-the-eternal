import '@fontsource/alegreya-sans/latin-400.css';
import '@fontsource/alegreya-sans/latin-700.css';
import '@fontsource/alegreya/latin-400-italic.css';
import '@fontsource/grenze-gotisch/latin-600.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { audio } from './game/audio/Audio';
import { paintingReady } from './game/render/models';
import { useSettings } from './stores/settings';
import './styles/base.css';
import './styles/hud.css';
import './styles/windows.css';
import './styles/path.css';

const volume = ({ master, sfx, music }: { master: number; sfx: number; music: number }) => audio.setVolume(master, sfx, music);
volume(useSettings.getState()); useSettings.subscribe(volume); audio.prepare();
// Portraits are drawn once, so the painting has to be there first
await paintingReady;
createRoot(document.getElementById('root')!).render(<App />);
