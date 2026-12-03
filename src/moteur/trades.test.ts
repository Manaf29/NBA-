import { describe, expect, it } from 'vitest';
import { nouvellePartie } from './saison';
import { choixDe, evaluerTrade, executerTrade, franchisePlayer, reponseIA, statutEquipe, valeurJoueur } from './trades';

const l = nouvellePartie('BOS', 5);

describe('trades', () => {
  it('chaque équipe a ses 8 choix (4 drafts, 2 tours) et un statut', () => {
    for (const e of l.equipes) {
      expect(choixDe(l, e.id)).toHaveLength(8);
      expect(['contender', 'playoffs', 'milieu', 'reconstruction']).toContain(statutEquipe(l, e.id));
    }
  });

  it('une star vaut bien plus que deux joueurs moyens ; une équipe qui reconstruit préfère la jeunesse', () => {
    const tous = Object.values(l.joueurs);
    const star = tous.find((j) => j.general >= 90 && j.age <= 30)!;
    const moyens = tous.filter((j) => j.general >= 76 && j.general <= 78 && j.age >= 26 && j.age <= 30).slice(0, 2);
    expect(valeurJoueur(l, star, 'milieu')).toBeGreaterThan(valeurJoueur(l, moyens[0], 'milieu') + valeurJoueur(l, moyens[1], 'milieu'));
    const vieux = tous.find((j) => j.age >= 34 && j.general >= 78)!;
    expect(valeurJoueur(l, vieux, 'reconstruction')).toBeLessThan(valeurJoueur(l, vieux, 'contender'));
  });

  it('une offre déséquilibrée est refusée, une offre généreuse acceptée, et la même règle sert dans les deux sens', () => {
    const copie = structuredClone(l);
    const partenaire = 'UTA';
    const leur = Object.values(copie.joueurs).filter((j) => j.equipeId === partenaire && j.contrat?.type !== 'twoWay').sort((a, b) => a.general - b.general)[0];
    const mien = Object.values(copie.joueurs).filter((j) => j.equipeId === 'BOS' && j.contrat?.type !== 'twoWay' && franchisePlayer(copie, 'BOS')?.id !== j.id).sort((a, b) => b.general - a.general)[0];
    const genereuse = { equipeA: 'BOS', equipeB: partenaire, joueursA: [mien.id], choixA: [], joueursB: [leur.id], choixB: [] };
    const b = evaluerTrade(copie, genereuse);
    expect(b.recuB).toBeGreaterThan(b.donneB);
    const inverse = { equipeA: partenaire, equipeB: 'BOS', joueursA: [leur.id], choixA: [], joueursB: [mien.id], choixB: [] };
    const bi = evaluerTrade(copie, inverse);
    expect(bi.recuB).toBeCloseTo(b.recuA, 5); // même calcul, quel que soit le sens
    const r = reponseIA(copie, genereuse);
    if (!b.probleme) {
      expect(r.accepte).toBe(true);
      executerTrade(copie, genereuse);
      expect(copie.joueurs[mien.id].equipeId).toBe(partenaire);
      expect(copie.joueurs[leur.id].equipeId).toBe('BOS');
    }
    expect(reponseIA(copie, { equipeA: 'BOS', equipeB: partenaire, joueursA: [], choixA: [], joueursB: [leur.id], choixB: [] }).accepte).toBe(false);
  });

  it('un joueur franchise ne part pas pour un simple choix de draft', () => {
    const fp = franchisePlayer(l, 'SAS')!;
    const r = reponseIA(l, { equipeA: 'BOS', equipeB: 'SAS', joueursA: [], choixA: [choixDe(l, 'BOS')[0]], joueursB: [fp.id], choixB: [] });
    expect(r.accepte).toBe(false);
  });
});
