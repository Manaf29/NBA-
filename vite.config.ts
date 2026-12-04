/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base: './' permet de servir le jeu depuis n'importe quel sous-dossier (GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Le serveur de publication (GitHub) est bien plus lent qu'un PC : on laisse de la marge aux simulations.
    testTimeout: 60000,
  },
});
