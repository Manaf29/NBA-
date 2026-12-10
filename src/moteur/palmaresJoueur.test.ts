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

describe('palmarès : leaders statistiques', () => {
  it('top 5 aux points/rebonds/passes, seulement le 1er aux interceptions, contres et 3 pts', () => {
    const l = nouvellePartie('BOS', 8);
    const ids = Object.keys(l.joueurs).slice(0, 8);
    const s = l.saison - 1;
    const ligne = (i: number, mj = 80) => ({
      saison: s,
      equipeId: 'BOS',
      mj,
      tit: mj,
      min: 30,
      pts: 30 - i,
      reb: 10 - i,
      ast: 8 - i,
      stl: 2 - i * 0.1,
      blk: 2 - i * 0.1,
      tov: 2,
      fgPct: 0.5,
      tpPct: 0.4,
      ftPct: 0.8,
      tpm: 300 - i * 10,
    });
    l.carrieres = Object.fromEntries(ids.map((id, i) => [id, [ligne(i)]]));
    // ids[7] : meilleures moyennes mais trop peu de matchs
    l.carrieres[ids[7]] = [{ ...ligne(-5, 20) }];
    const cles = (id: string) => palmaresJoueur(l, id).groupes.map((g) => g.cle);
    expect(cles(ids[0])).toEqual(expect.arrayContaining(['lead-pts', 'lead-reb', 'lead-ast', 'lead-stl', 'lead-blk']));
    const troisieme = palmaresJoueur(l, ids[2]).groupes.find((g) => g.cle === 'top5-pts')!;
    expect(troisieme.libelle).toBe('Top 5 au scoring');
    expect(troisieme.details[0]).toMatch(/\(3e, 28,0 pts\)/);
    // 3e aux interceptions : rien (seulement le 1er compte)
    expect(cles(ids[2]).some((c) => c.includes('stl'))).toBe(false);
    expect(cles(ids[5]).some((c) => c.startsWith('top5'))).toBe(false);
    expect(cles(ids[7]).some((c) => c === 'lead-pts')).toBe(false);
    // 3 pts : au total, sans minimum de matchs
    expect(cles(ids[7])).toContain('lead-tpm');
  });
});
