import { describe, expect, it } from 'vitest';
import { jourAllStar } from './allstar';
import { palmaresJoueur } from './palmaresJoueur';
import { nouvellePartie, simulerJour } from './saison';

describe('palmarès : week-end All-Star', () => {
  it('les joueurs du Rising Stars et des concours le voient sur leur fiche', () => {
    const l = nouvellePartie('BOS', 5);
    l.phase = 'saison';
    const j = jourAllStar(l);
    while (l.jour <= j && l.phase === 'saison') simulerJour(l);
    const as = l.allStar?.find((a) => a.saison === l.saison);
    expect(as).toBeTruthy();
    const rookie = as!.rookies.boxA[0].id;
    const cles = palmaresJoueur(l, rookie).groupes.map((g) => g.cle);
    expect(cles).toContain('rising');
    expect(palmaresJoueur(l, as!.rookies.mvp).groupes.map((g) => g.cle)).toContain('mvpRising');
    const tireur = as!.troisPoints.tours[0].find((x) => x.id !== as!.troisPoints.vainqueur)!.id;
    expect(palmaresJoueur(l, tireur).groupes.map((g) => g.cle)).toContain('3ptsPart');
  }, 120000);
});
