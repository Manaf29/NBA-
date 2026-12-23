import { describe, expect, it } from 'vitest';
import { annoncesDebutSaison, projetApresCarriere, retraiteEnvisagee } from './projets';
import { nouvellePartie } from './saison';

describe('projets du joueur', () => {
  it('jeune : pas de retraite en vue, projet encore vague', () => {
    const l = nouvellePartie('BOS', 99);
    const jeune = Object.values(l.joueurs).find((j) => j.age <= 22)!;
    expect(retraiteEnvisagee(l, jeune).statut).toBe('loin');
    expect(projetApresCarriere(l, jeune).certitude).toBe('vague');
  });

  it('vétéran : une année de retraite plausible, et un projet stable d’un appel à l’autre', () => {
    const l = nouvellePartie('BOS', 99);
    const vieux = Object.values(l.joueurs).filter((j) => j.age >= 34 && j.equipeId !== 'FA');
    expect(vieux.length).toBeGreaterThan(5);
    for (const j of vieux) {
      const r = retraiteEnvisagee(l, j);
      expect(r.statut).not.toBe('loin');
      if (r.annee) expect(r.annee - l.saison).toBeLessThanOrEqual(7);
      expect(projetApresCarriere(l, j)).toEqual(projetApresCarriere(l, j));
    }
    expect(projetApresCarriere(l, l.joueurs['lebrun-jaymes']).voie).toBe('gm');
  });

  it('tournée d’adieu : une star proche de la fin l’annonce, et elle prend sa retraite à coup sûr', () => {
    const l = nouvellePartie('BOS', 99);
    l.saison += 2; // après la période où les stars actuelles sont protégées
    const star = Object.values(l.joueurs).find((j) => j.id === 'demarr-derozen')!;
    annoncesDebutSaison(l);
    expect(l.dernieresSaisons?.[l.saison]).toContain(star.id);
    expect(retraiteEnvisagee(l, star).statut).toBe('derniere');
    expect(l.actualites?.some((a) => a.titre.includes('dernière saison'))).toBe(true);
  });
});
