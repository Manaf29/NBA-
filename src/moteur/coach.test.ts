import { describe, expect, it } from 'vitest';
import { BASE_ATTRIBUT, POINTS_A_REPARTIR, creerCoach, REPUTATION_PASSE } from './coach';
import { evaluerOffre } from './freeagency';
import { nouvellePartie } from './saison';

describe('coach', () => {
  it('le passé fixe la réputation de départ ; on ne peut pas dépasser les points', () => {
    const base = { nom: 'Test', nationalite: 'FR', age: 40, apparence: '🧔🏽', attributs: { tactique: 60, motivation: 60, developpement: 60, negociation: 60, detection: 60 } };
    expect(creerCoach({ ...base, passe: 'nba' }).reputation).toBe(REPUTATION_PASSE.nba);
    expect(creerCoach({ ...base, passe: 'aucun' }).reputation).toBeLessThan(REPUTATION_PASSE.nba);
    const trop = { tactique: 90, motivation: 90, developpement: 90, negociation: 90, detection: 90 };
    expect(BASE_ATTRIBUT * 5 + POINTS_A_REPARTIR).toBeLessThan(450);
    expect(() => creerCoach({ ...base, passe: 'aucun', attributs: trop })).toThrow();
  });

  it('un bon négociateur rend ses offres plus attirantes', () => {
    const fort = nouvellePartie('BOS', 1, {}, creerCoach({ nom: 'A', nationalite: 'FR', age: 40, apparence: '🧔🏽', passe: 'aucun', attributs: { tactique: 40, motivation: 40, developpement: 40, negociation: 90, detection: 90 } }));
    const faible = nouvellePartie('BOS', 1, {}, creerCoach({ nom: 'B', nationalite: 'FR', age: 40, apparence: '🧔🏽', passe: 'aucun', attributs: { tactique: 90, motivation: 90, developpement: 40, negociation: 40, detection: 40 } }));
    const j = Object.values(fort.joueurs).find((x) => x.general >= 80)!;
    const o = { equipeId: 'BOS', salaire: 20e6, annees: 3, role: 'titulaire' as const };
    expect(evaluerOffre(fort, j, o)).toBeGreaterThan(evaluerOffre(faible, faible.joueurs[j.id], o));
  });
});
