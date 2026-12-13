import { describe, expect, it } from 'vitest';
import { annonceDue, marquerAnnonce } from './annonces';
import { jourAllStar } from './allstar';
import { nouvellePartie, simulerJour } from './saison';

describe('grands moments et MVP des finales de conférence', () => {
  it('annonce le All-Star, le play-in, les playoffs puis les Finales, une seule fois chacun ; MVP de conférence au palmarès', () => {
    const l = nouvellePartie('BOS', 2024);
    const vus: string[] = [];
    let garde = 0;
    while (l.phase !== 'terminee' && garde++ < 400) {
      if (l.phase === 'saison' && l.jour === jourAllStar(l)) expect(annonceDue(l)?.type).toBe('allstar');
      const a = annonceDue(l);
      if (a) {
        vus.push(a.type);
        marquerAnnonce(l, a);
        expect(annonceDue(l)).toBeNull();
      }
      simulerJour(l);
    }
    expect(vus).toEqual(['allstar', 'playin', 'playoffs', 'finales']);
    const p = l.palmares.find((x) => x.saison === l.saison)!;
    expect(p.mvpConference?.Est).toBeTruthy();
    expect(p.mvpConference?.Ouest).toBeTruthy();
    const finaleEst = l.series.find((s) => s.tour === 3 && s.conference === 'Est')!;
    expect(l.joueurs[p.mvpConference!.Est!].equipeId).toBe(finaleEst.vainqueur);
    expect(p.mvpFinales).toBe(l.series.find((s) => s.tour === 4)!.mvp);
    expect((l.actualites ?? []).some((x) => x.titre.includes('MVP des finales de conférence'))).toBe(true);
  }, 120000);
});
