import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { MiseAJour } from './ui/MiseAJour';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/barlow-condensed/latin-500.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/source-serif-4/latin-400.css';
import '@fontsource/source-serif-4/latin-400-italic.css';
import '@fontsource/source-serif-4/latin-700.css';
import '@fontsource/source-serif-4/latin-800.css';
import './ui/styles.css';
import { activerPack, packEnregistre } from './moteur/packNoms';

// Pack de noms importé sur cet appareil : appliqué avant tout affichage.
activerPack(packEnregistre());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <MiseAJour />
  </StrictMode>,
);
