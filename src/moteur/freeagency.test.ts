import { describe, expect, it } from 'vitest';
import { budgetPour, evaluerOffre, faireOffre, jourFreeAgency } from './freeagency';
import { lancerSaison, nouvellePartie, ouvrirIntersaison, simulerJours, type Ligue } from './saison';

const base: Ligue = nouvellePartie('BOS', 99);
simulerJours(base, 400);
ouvrirIntersaison(base);

describe('free agency', () => {
  it("s'ouvre après la draft avec des demandes pour chaque agent libre", () => {
    expect(base.phase).toBe('intersaison');
    const libres = Object.values(base.joueurs).filter((j) => j.equipeId === 'FA');
    expect(libres.length).toBeGreaterThan(30);
    for (const j of libres) expect(base.freeAgency!.demandes[j.id]).toBeTruthy();
  });

  it('une meilleure offre plaît plus ; une promesse de banc déplaît à un bon joueur', () => {
    const j = Object.values(base.joueurs)
      .filter((x) => x.equipeId === 'FA')
      .sort((a, b) => b.general - a.general)[0];
    const d = base.freeAgency!.demandes[j.id];
    const o = { equipeId: 'BOS', salaire: d.salaire, annees: d.annees, role: 'titulaire' as const };
    expect(evaluerOffre(base, j, { ...o, salaire: d.salaire * 1.2 })).toBeGreaterThan(evaluerOffre(base, j, o));
    expect(evaluerOffre(base, j, { ...o, role: 'banc' })).toBeLessThan(evaluerOffre(base, j, o));
  });

  it('je signe un joueur avec une offre généreuse ; le budget est respecté', () => {
    const l: Ligue = structuredClone(base);
    const j = Object.values(l.joueurs)
      .filter((x) => x.equipeId === 'FA' && l.freeAgency!.demandes[x.id].salaire <= budgetPour(l, 'BOS', x).max * 0.8)
      .sort((a, b) => b.general - a.general)[0];
    const b = budgetPour(l, 'BOS', j);
    expect(faireOffre(l, { joueurId: j.id, salaire: b.max * 10, annees: 2, role: 'titulaire' })).toMatch(/Trop cher/);
    const d = l.freeAgency!.demandes[j.id];
    expect(faireOffre(l, { joueurId: j.id, salaire: Math.min(b.max, d.salaire * 1.25), annees: d.annees, role: 'titulaire', option: 'joueur' })).toBeNull();
    jourFreeAgency(l);
    expect(l.joueurs[j.id].equipeId).toBe('BOS');
  });

  it('la saison se lance avec des effectifs complets', () => {
    const l: Ligue = structuredClone(base);
    lancerSaison(l);
    expect(l.phase).toBe('saison');
    for (const e of l.equipes) {
      const n = Object.values(l.joueurs).filter((j) => j.equipeId === e.id && j.contrat?.type !== 'twoWay').length;
      expect(n).toBeGreaterThanOrEqual(13);
      expect(n).toBeLessThanOrEqual(16);
    }
  });
});
