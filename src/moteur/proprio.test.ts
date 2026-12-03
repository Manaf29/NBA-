import { describe, expect, it } from 'vitest';
import { accepterOffre, evaluerSaison, negociationPossible, objectifSaison, proposerVision, refuserOffres, VISIONS } from './proprio';
import { nouvellePartie, ouvrirIntersaison } from './saison';

describe('proprio', () => {
  it('fixe un objectif, une vision et un budget dès la création', () => {
    const l = nouvellePartie('OKC', 3);
    expect(l.proprio).toBeDefined();
    expect(l.proprio!.confiance).toBe(60);
    expect(l.budgetStaff).toBeGreaterThan(6e6);
    // Le champion en titre vise haut, une équipe en reconstruction vise le développement ou le play-in.
    expect(['finale', 'titre']).toContain(objectifSaison(l, 'OKC', 'patient'));
  });

  it('juge la saison sur l’objectif, puis renvoie le coach et propose des offres', () => {
    const l = nouvellePartie('OKC', 3);
    const p = l.proprio!;
    p.objectif = 'titre';
    const ev = evaluerSaison(l, 'Champion', 64)!;
    expect(ev.delta).toBeGreaterThan(0);
    for (let i = 0; i < 4 && !l.emploi?.licencie; i++) evaluerSaison(l, 'Pas de playoffs', 25);
    expect(l.emploi?.licencie).toBe(true);
    expect(l.emploi!.offres.length).toBeGreaterThanOrEqual(1);
    expect(() => refuserOffres(l)).toThrow();
    l.phase = 'terminee';
    expect(() => ouvrirIntersaison(l)).toThrow(/renvoyé/);
    const nouvelle = l.emploi!.offres[0].equipeId;
    accepterOffre(l, nouvelle);
    expect(l.equipeJoueur).toBe(nouvelle);
    expect(l.staff).toHaveLength(12);
    expect(l.proprio!.evaluations).toHaveLength(0);
    expect(l.emploi).toBeUndefined();
  });

  it('négocie la vision une fois par saison', () => {
    const l = nouvellePartie('WAS', 5);
    expect(negociationPossible(l)).toBe(true);
    const r = proposerVision(l, 0); // le plus ambitieux est toujours accepté
    expect(r.acceptee).toBe(true);
    expect(l.proprio!.vision.ans).toBe(VISIONS[0].ans);
    expect(negociationPossible(l)).toBe(false);
    expect(proposerVision(l, 3).acceptee).toBe(false);
  });
});
