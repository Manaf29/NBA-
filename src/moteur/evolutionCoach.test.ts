import { describe, expect, it } from 'vitest';
import { evoluerCoach } from './evolutionCoach';
import { migrerLigue, nouvellePartie } from './saison';

describe('évolution du coach', () => {
  it('une grosse saison fait monter la tactique, une seule fois par saison', () => {
    const l = nouvellePartie('BOS', 2024);
    const avant = l.coach.attributs.tactique;
    evoluerCoach(l, 'Champion', 62, 45);
    expect(l.coach.attributs.tactique).toBeGreaterThan(avant);
    const apres = { ...l.coach.attributs };
    evoluerCoach(l, 'Champion', 62, 45);
    expect(l.coach.attributs).toEqual(apres);
    expect(l.coach.historiqueNotes).toHaveLength(1);
  });

  it('une saison ratée fait baisser la tactique, jamais sous 30 ni au-dessus de 90', () => {
    const l = nouvellePartie('BOS', 2024);
    l.coach.attributs.tactique = 31;
    l.coach.progresNotes = { tactique: 0, motivation: 0, developpement: 0, negociation: 0, detection: 0 };
    evoluerCoach(l, 'Pas de playoffs', 20, 45);
    expect(l.coach.attributs.tactique).toBeLessThan(31);
    expect(l.coach.attributs.tactique).toBeGreaterThanOrEqual(30);
  });

  it('les notes jamais réglées (60 partout) passent à 70', () => {
    const l = nouvellePartie('BOS', 2024);
    l.coach.attributs = { tactique: 60, motivation: 60, developpement: 60, negociation: 60, detection: 60 };
    migrerLigue(l);
    expect(Object.values(l.coach.attributs).every((x) => x === 70)).toBe(true);
  });
});
