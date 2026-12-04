import { describe, expect, it } from 'vitest';
import { etapesPreparation, jouerMatchPresaison, nouvellePartie, planifierPresaison, trouverResultat } from './saison';

describe('présaison match par match', () => {
  it('4 matchs programmés, joués un par un avec leur feuille de match ; pronostics publiés à la fin', () => {
    const l = nouvellePartie('BOS', 5);
    const p = planifierPresaison(l);
    expect(p.matchs).toHaveLength(4);
    expect(p.matchs.every((m) => m.pour === undefined)).toBe(true);
    const m1 = jouerMatchPresaison(l)!;
    expect(m1.pour).toBeDefined();
    expect(trouverResultat(l, m1.resultat!.id)?.libelle).toBe('Présaison');
    expect(etapesPreparation(l).find((e) => e.id === 'presaison')!.faite).toBe(false);
    expect(l.previsions.some((v) => v.saison === l.saison)).toBe(false);
    while (jouerMatchPresaison(l));
    expect(etapesPreparation(l).find((e) => e.id === 'presaison')!.faite).toBe(true);
    expect(l.previsions.some((v) => v.saison === l.saison)).toBe(true);
    expect(Object.keys(l.resultats)).toHaveLength(0); // rien au classement
  });
});
