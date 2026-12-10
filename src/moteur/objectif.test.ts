import { describe, expect, it } from 'vitest';
import { evaluerSaison, negociationObjectifPossible, objectifsProposables, proposerObjectif, repondreContreOffre } from './proprio';
import { nouvellePartie, rencontrerProprio } from './saison';

describe('négocier l’objectif avec le proprio', () => {
  const partie = () => {
    const l = nouvellePartie('CLE', 31);
    rencontrerProprio(l);
    return l;
  };

  it('il accepte un objectif plus ambitieux, et on ne rediscute pas deux fois', () => {
    const l = partie();
    expect(negociationObjectifPossible(l)).toBe(true);
    const r = proposerObjectif(l, { objectif: 'titre' });
    expect(r.issue).toBe('accepte');
    expect(l.proprio!.objectif).toBe('titre');
    expect(negociationObjectifPossible(l)).toBe(false);
  });

  it('trop bas : juste milieu proposé, puis refus net si on exagère', () => {
    const l = partie();
    l.proprio!.objectif = 'finaleConf';
    l.proprio!.personnalite = 'gagnant';
    l.proprio!.confiance = 50;
    l.coach.attributs.negociation = 50;
    const r = proposerObjectif(l, { objectif: 'playoffs' });
    expect(r.issue).toBe('contre');
    const contre = l.proprio!.contreOffre!;
    expect(contre).toBeDefined();
    expect(repondreContreOffre(l, true)).toContain('Marché conclu');
    expect(l.proprio!.objectif).toBe(contre.objectif);
    const l2 = partie();
    Object.assign(l2.proprio!, { objectif: 'titre', personnalite: 'gagnant', confiance: 50 });
    l2.coach.attributs.negociation = 50;
    const wins = objectifsProposables(l2).find((o) => o.objectif === 'victoires')!;
    expect(proposerObjectif(l2, wins).issue).toBe('refuse');
    expect(l2.proprio!.objectif).toBe('titre');
  });

  it('objectif « gagner N matchs » jugé sur les victoires', () => {
    const l = partie();
    // Proprio neutre : on juge l'objectif seul (pas la taxe de luxe d'un proprio économe).
    Object.assign(l.proprio!, { objectif: 'victoires', cibleVictoires: 30, confiance: 60, personnalite: 'patient' });
    const ok = evaluerSaison(l, 'Pas de playoffs', 34)!;
    expect(ok.delta).toBeGreaterThan(0);
    expect(ok.libelle).toBe('Gagner au moins 30 matchs');
    Object.assign(l.proprio!, { objectif: 'victoires', cibleVictoires: 30 });
    expect(evaluerSaison(l, 'Pas de playoffs', 20)!.delta).toBeLessThan(0);
  });
});
