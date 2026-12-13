import { describe, expect, it } from 'vitest';
import { awardsPublies, type ResultatAward } from './awards';
import { palmaresJoueur } from './palmaresJoueur';
import { nouvellePartie } from './saison';

describe('pas de spoiler avant la cérémonie', () => {
  it('les awards de la saison restent cachés sur les fiches tant que la cérémonie n’est pas finie', () => {
    const l = nouvellePartie('BOS', 5);
    const id = Object.keys(l.joueurs)[0];
    const mvp: ResultatAward = {
      saison: l.saison,
      type: 'mvp',
      votants: 100,
      votes: [{ id, nom: 'X', equipeId: 'BOS', points: 1000, premiers: 100, stats: '' }],
    };
    l.awards = [mvp];
    l.phase = 'terminee';
    expect(awardsPublies(l)).toHaveLength(0);
    expect(palmaresJoueur(l, id).groupes.some((g) => g.cle === 'mvp')).toBe(false);
    l.ceremonieVue = l.saison;
    expect(awardsPublies(l)).toHaveLength(1);
    expect(palmaresJoueur(l, id).groupes.some((g) => g.cle === 'mvp')).toBe(true);
  });
});
