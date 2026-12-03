import { describe, expect, it } from 'vitest';
import { preparerContinuer } from './continuer';
import { nouvellePartie, prochainMatch, simulerJour } from './saison';

describe('continuer', () => {
  it('avance puis s’arrête à un événement (au plus tard le prochain jour de match)', () => {
    const l = nouvellePartie('BOS', 5);
    const raisons: string[] = [];
    for (let k = 0; k < 12; k++) {
      const { stop, etat } = preparerContinuer(l);
      let n = 0;
      while (!stop(l, n)) {
        simulerJour(l);
        n++;
      }
      expect(n).toBeGreaterThanOrEqual(1);
      expect(etat.arret).not.toBeNull();
      raisons.push(etat.arret!.raison);
      if (etat.arret!.raison === 'Jour de match') expect(prochainMatch(l, 'BOS')!.jour).toBe(l.jour);
    }
    expect(raisons).toContain('Jour de match');
  });
});

import { monMatchDuJour, simulerMatchDirect } from './saison';

describe('match en direct', () => {
  it('une décision ne change pas ce qui s’est passé avant, et le résultat imposé est inscrit', () => {
    const l = nouvellePartie('BOS', 9);
    while (!monMatchDuJour(l)) simulerJour(l);
    const a = simulerMatchDirect(l)!;
    const t = 1500;
    const b = simulerMatchDirect(l, [{ t, equipeId: 'BOS', tempsMort: true, discours: 'motivant', tactique: { rythme: 'rapide' } }])!;
    const ec = (x: { periode: number; restant: number }) => (x.periode < 4 ? x.periode * 720 + (720 - x.restant) : 2880 + (x.periode - 4) * 300 + (300 - x.restant));
    const avantA = a.actions!.filter((x) => ec(x) < t - 30).map((x) => x.texte);
    const avantB = b.actions!.filter((x) => ec(x) < t - 30).map((x) => x.texte);
    expect(avantB).toEqual(avantA);
    expect(b.actions!.some((x) => x.texte.includes('Temps mort'))).toBe(true);
    const m = monMatchDuJour(l)!;
    simulerJour(l, undefined, b);
    expect(l.resultats[m.id].scoreDom).toBe(b.scoreDom);
    expect(l.resultats[m.id].scoreExt).toBe(b.scoreExt);
  });
});
