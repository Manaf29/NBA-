import { describe, expect, it } from 'vitest';
import { attributCoach } from './coach';
import { coachDe } from './coachsia';
import { modeDuMatch } from './entrainement';
import { nouvellePartie, ouvrirIntersaison, simulerJour } from './saison';
import { acheter, bonusBienEtre, cibleBienEtre, enVacances, investir, partirEnVacances, patrimoine, salaireCoach, vendre, viePerso } from './vieperso';

describe('vie perso', () => {
  it('achats, revente, placements', () => {
    const l = nouvellePartie('BOS', 61);
    const v = viePerso(l);
    v.argent = 5_000_000;
    const cible = cibleBienEtre(v);
    expect(acheter(l, 'manoir')).not.toBeNull(); // trop cher
    expect(acheter(l, 'villa')).toBeNull();
    expect(acheter(l, 'villa')).not.toBeNull(); // déjà à moi
    expect(cibleBienEtre(v)).toBe(cible + 8);
    expect(v.argent).toBe(1_500_000);
    expect(vendre(l, 'villa')).toBeNull();
    expect(v.argent).toBe(1_500_000 + 3_500_000 * 0.7);
    expect(investir(l, 'livret', 1_000_000)).toBeNull();
    expect(investir(l, 'bourse', 1e9)).not.toBeNull();
    expect(patrimoine(v)).toBe(v.argent + 1_000_000);
  });

  it('le bien-être module la motivation du coach', () => {
    const l = nouvellePartie('BOS', 62);
    const base = l.coach.attributs.motivation;
    viePerso(l).bienEtre = 100;
    expect(bonusBienEtre(l)).toBe(5);
    expect(attributCoach(l, 'BOS', 'motivation')).toBe(Math.min(99, base + 5));
    viePerso(l).bienEtre = 10;
    expect(attributCoach(l, 'BOS', 'motivation')).toBe(base - 5);
    expect(attributCoach(l, 'NYK', 'motivation')).toBe(coachDe(l, 'NYK')!.attributs.motivation);
  });

  it('vacances : le staff dirige, puis le plan revient ; salaire et primes en fin de saison', () => {
    const l = nouvellePartie('BOS', 63);
    for (let i = 0; i < 10; i++) simulerJour(l);
    const avant = viePerso(l).bienEtre;
    expect(partirEnVacances(l, 4, 'legere')).toBeNull();
    expect(partirEnVacances(l, 4, 'legere')).not.toBeNull(); // une fois par saison
    expect(enVacances(l)).toBe(true);
    expect(viePerso(l).bienEtre).toBeGreaterThan(avant);
    const m = l.calendrier.find((x) => x.jour >= l.jour && (x.domicile === 'BOS' || x.exterieur === 'BOS'))!;
    expect(modeDuMatch(l, m.id)).toBe('delegue');
    expect(l.entrainement!.plan.intensite).toBe('legere');
    for (let i = 0; i < 4; i++) simulerJour(l);
    expect(enVacances(l)).toBe(false);
    expect(l.entrainement!.plan.delegue).toBe(true); // plan d'avant remis
    const argent = viePerso(l).argent;
    while (l.phase !== 'terminee') simulerJour(l);
    expect(viePerso(l).argent).toBeGreaterThanOrEqual(argent + salaireCoach(l.coach.reputation) - 1);
    expect(viePerso(l).historique.some((h) => h.libelle === 'Salaire de la saison')).toBe(true);
    ouvrirIntersaison(l);
    expect(viePerso(l).bienEtre).toBeGreaterThanOrEqual(cibleBienEtre(viePerso(l)));
  }, 30000);
});
