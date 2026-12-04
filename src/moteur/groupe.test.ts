import { describe, expect, it } from 'vitest';
import {
  bonusCapitaine,
  choisirCauserie,
  contexteCauserie,
  effetCauserie,
  etatGroupe,
  leadership,
  objectifRealiste,
  reunionPossible,
  tenirReunion,
  type ContexteCauserie,
} from './groupe';
import { nouvellePartie, simulerJour, jouerMatchsPresaison } from './saison';

const ctx = (p: Partial<ContexteCauserie>): ContexteCauserie => ({
  matchId: 'x',
  adversaire: 'NYK',
  enjeu: 1,
  ecartNiveau: 0,
  serie: 0,
  moralMoyen: 60,
  repetitions: { motivant: 0, exigeant: 0, calme: 0, detendu: 0 },
  indices: [],
  ...p,
});

describe('causeries', () => {
  it('le même ton n’a pas le même effet selon le contexte', () => {
    expect(effetCauserie('motivant', ctx({ enjeu: 2 })).moral).toBeGreaterThan(effetCauserie('motivant', ctx({})).moral);
    expect(effetCauserie('exigeant', ctx({ moralMoyen: 40 })).moral).toBeLessThan(0);
    expect(effetCauserie('exigeant', ctx({ serie: -3 })).forme).toBeGreaterThan(1);
    expect(effetCauserie('detendu', ctx({ ecartNiveau: 4 })).forme).toBeLessThan(0);
    expect(effetCauserie('detendu', ctx({ moralMoyen: 42 })).moral).toBeGreaterThanOrEqual(3);
    // La répétition use le discours.
    const usé = effetCauserie('motivant', ctx({ enjeu: 2, repetitions: { motivant: 3, exigeant: 0, calme: 0, detendu: 0 } }));
    expect(usé.moral).toBeLessThan(effetCauserie('motivant', ctx({ enjeu: 2 })).moral);
  });

  it('la causerie choisie s’applique juste avant le match et entre dans l’historique', () => {
    const l = nouvellePartie('BOS', 31);
    while (!contexteCauserie(l)) simulerJour(l);
    const c = contexteCauserie(l)!;
    expect(c.indices.length).toBeGreaterThan(0);
    choisirCauserie(l, 'motivant');
    expect(etatGroupe(l).causerie?.matchId).toBe(c.matchId);
    simulerJour(l);
    expect(etatGroupe(l).causerie).toBeUndefined();
    expect(etatGroupe(l).historique).toHaveLength(1);
    expect(l.resultats[c.matchId]).toBeDefined();
  });
});

describe('réunion de rentrée', () => {
  it('objectif, règles et capitaine, une fois par saison', () => {
    const l = nouvellePartie('OKC', 32); jouerMatchsPresaison(l);
    expect(reunionPossible(l)).toBe(true);
    const realiste = objectifRealiste(l);
    expect(['titre', 'playoffs']).toContain(realiste);
    const eff = Object.values(l.joueurs).filter((j) => j.equipeId === 'OKC');
    const veteran = [...eff].sort((a, b) => leadership(b) - leadership(a))[0];
    const r = tenirReunion(l, { objectif: realiste, regles: 'stricte', capitaine: veteran.id });
    expect(r.ok).toBe(true);
    expect(r.reactions.some((x) => x.includes('réaliste'))).toBe(true);
    expect(etatGroupe(l).capitaine).toBe(veteran.id);
    expect(reunionPossible(l)).toBe(false);
    expect(tenirReunion(l, { objectif: 'titre', regles: 'souple', capitaine: veteran.id }).ok).toBe(false);
    expect(bonusCapitaine(l, 'OKC')).toBe((leadership(veteran) - 50) / 16);
    expect(bonusCapitaine(l, 'BOS')).toBe(0);
  });

  it('un objectif trop modeste déçoit les cadres', () => {
    const l = nouvellePartie('OKC', 33);
    const star = Object.values(l.joueurs)
      .filter((j) => j.equipeId === 'OKC')
      .sort((a, b) => b.general - a.general)[0];
    const avant = star.moral;
    tenirReunion(l, { objectif: 'progresser', regles: 'equilibree', capitaine: star.id });
    // −1 −3 (objectif) +6 (capitaine)
    expect(star.moral).toBe(Math.min(95, avant + 2));
  });
});
