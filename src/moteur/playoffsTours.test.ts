import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { arretCalendrier, tourEnCours } from './continuer';
import { annonceDue, marquerAnnonce } from './annonces';
import { nouvellePartie, simulerJour } from './saison';

describe('playoffs tour par tour', () => {
  it('la simulation s’arrête à la fin de chaque tour', () => {
    const l = nouvellePartie('BOS', 21);
    l.phase = 'saison' as typeof l.phase;
    let garde = 0;
    while (l.phase !== 'playoffs' && garde++ < 400) simulerJour(l);
    expect(l.phase).toBe('playoffs');
    expect(tourEnCours(l)).toBe(1);
    const arrets: string[] = [];
    while (l.phase === 'playoffs' && garde++ < 800) {
      simulerJour(l);
      const a = arretCalendrier(l);
      if (a) arrets.push(a.raison);
      // L'annonce plein écran est vue (comme dans le jeu) : elle ne bloque plus la suite.
      const an = annonceDue(l);
      if (an) marquerAnnonce(l, an);
    }
    expect(arrets).toEqual([
      'Les playoffs commencent',
      'Fin du 1er tour : place aux demi-finales de conférence',
      'Fin des demi-finales de conférence : place aux finales de conférence',
      `Fin des finales de conférence : place aux Finales ${LIGUE}`,
    ]);
  }, 300000);
});
