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

describe('palmarès : top 5 des awards', () => {
  it('un joueur classé 2e à 5e d’un award le voit sur sa fiche, avec son rang', () => {
    const l = nouvellePartie('BOS', 6);
    const ids = Object.keys(l.joueurs).slice(0, 7);
    const vote = (id: string) => ({ id, equipeId: 'BOS', nom: id, stats: '', points: 1, premiers: 0 });
    l.awards = [{ saison: l.saison, type: 'mvp', votants: 100, votes: ids.map(vote) } as never];
    const groupes = (id: string) => palmaresJoueur(l, id).groupes;
    expect(groupes(ids[0]).map((g) => g.cle)).toContain('mvp');
    const troisieme = groupes(ids[2]).find((g) => g.cle === 'mvp-top5')!;
    expect(troisieme.libelle).toBe('Top 5 MVP');
    expect(troisieme.details[0]).toMatch(/\(3e\)$/);
    expect(groupes(ids[4]).some((g) => g.cle === 'mvp-top5')).toBe(true);
    expect(groupes(ids[5]).some((g) => g.cle === 'mvp-top5')).toBe(false);
  });
});
