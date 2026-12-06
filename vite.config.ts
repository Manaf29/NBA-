/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Numéro de version du jeu (le commit publié). L'appli Android compare le sien à celui du site
// (version.json) pour se mettre à jour toute seule.
const VERSION_JEU = process.env.VERSION_JEU ?? 'dev';

const fichierVersion: Plugin = {
  name: 'version-jeu',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: VERSION_JEU }) });
  },
};

// base: './' permet de servir le jeu depuis n'importe quel sous-dossier (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react(), fichierVersion],
  define: { __VERSION_JEU__: JSON.stringify(VERSION_JEU) },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Le serveur de publication (GitHub) est bien plus lent qu'un PC : on laisse de la marge aux simulations.
    testTimeout: 60000,
  },
});
