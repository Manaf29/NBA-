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
import { demarrerLangue } from './i18n/langue';
import { pc, preparerPC } from './ui/pc';
import { activerPack, packEnregistre } from './moteur/packNoms';

// Pack de noms importé sur cet appareil : appliqué avant tout affichage.
activerPack(packEnregistre());

preparerPC();

// La langue est prête avant le premier écran : pas de texte qui change sous les yeux.
demarrerLangue().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <MiseAJour />
    </StrictMode>,
  );
  // Appli PC : cette version démarre bien (sinon l'appli reviendrait à la précédente).
  setTimeout(() => pc?.pret(), 1500);
});
