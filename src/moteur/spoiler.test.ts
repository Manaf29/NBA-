import { describe, expect, it } from 'vitest';
import { awardsPublies, type ResultatAward } from './awards';
import { publierAwards } from './actualites';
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

  it('le message « ton joueur élu » arrive à la fin de la cérémonie, une seule fois', () => {
    const l = nouvellePartie('BOS', 5);
    const j = Object.values(l.joueurs).find((x) => x.equipeId === 'BOS')!;
    l.awards = [{ saison: l.saison, type: 'mip', votants: 100, votes: [{ id: j.id, nom: j.nom, equipeId: 'BOS', points: 1000, premiers: 100, stats: '' }] }];
    l.phase = 'terminee';
    const avant = (l.notifications ?? []).filter((n) => n.cat === 'recompense').length;
    l.ceremonieVue = l.saison;
    publierAwards(l);
    publierAwards(l);
    expect((l.notifications ?? []).filter((n) => n.cat === 'recompense').length).toBe(avant + 1);
  });
});
