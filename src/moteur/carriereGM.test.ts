import { describe, expect, it } from 'vitest';
import {
  accepterContreOffreGM,
  contratGM,
  demanderBudgetStaff,
  demanderFeuVertTaxe,
  distinctions,
  proposerContratGM,
  renegociationOuverte,
  prolongationAutomatique,
} from './carriereGM';
import { nouveauBudget } from './proprio';
import { nouvellePartie } from './saison';

describe('carrière du GM', () => {
  it('contrat de 3 saisons, renégociable seulement à l’échéance', () => {
    const l = nouvellePartie('BOS', 3);
    const c = contratGM(l);
    expect(c.fin).toBe(l.saison + 2);
    expect(renegociationOuverte(l)).toBe(false);
    // Fin de la dernière saison du contrat.
    l.saison = c.fin;
    l.phase = 'terminee';
    expect(renegociationOuverte(l)).toBe(true);
  });

  it('un proprio confiant accepte une hausse raisonnable ; une demande trop haute donne une contre-offre', () => {
    const l = nouvellePartie('BOS', 3);
    const c = contratGM(l);
    l.saison = c.fin;
    l.phase = 'terminee';
    l.proprio!.confiance = 95;
    const avant = c.salaire;
    const r = proposerContratGM(l, 0.1, 4);
    expect(r.issue).toBe('accepte');
    expect(l.contratGM!.salaire).toBeGreaterThan(avant);
    expect(l.contratGM!.fin).toBe(c.fin + 4);
    expect(renegociationOuverte(l)).toBe(false);

    const l2 = nouvellePartie('BOS', 3);
    const c2 = contratGM(l2);
    l2.saison = c2.fin;
    l2.phase = 'terminee';
    l2.proprio!.confiance = 40;
    const r2 = proposerContratGM(l2, 0.5, 5);
    expect(r2.issue).toBe('contre');
    expect(l2.contratGM!.contreOffre!.ans).toBeLessThan(5);
    accepterContreOffreGM(l2);
    expect(l2.contratGM!.fin).toBeGreaterThan(c2.fin);
  });

  it('sans accord, prolongation automatique d’un an', () => {
    const l = nouvellePartie('BOS', 3);
    const c = contratGM(l);
    l.saison = c.fin + 1;
    prolongationAutomatique(l);
    expect(l.contratGM!.fin).toBe(l.saison);
    expect(l.contratGM!.salaire).toBe(c.salaire);
  });

  it('budgets : hausse du staff appliquée la saison suivante, feu vert taxe selon la confiance', () => {
    const l = nouvellePartie('BOS', 3);
    l.phase = 'terminee';
    l.proprio!.confiance = 100;
    l.proprio!.personnalite = 'flambeur';
    const r = demanderBudgetStaff(l, 0.1);
    expect(r.issue).toBe('accepte');
    expect(demanderBudgetStaff(l, 0.2).issue).toBe('refuse'); // déjà discuté
    const sans = l.budgetStaff;
    l.saison++;
    nouveauBudget(l);
    expect(l.budgetStaff).toBeGreaterThan(sans * 1.05);
    l.phase = 'intersaison';
    expect(demanderFeuVertTaxe(l).issue).toBe('accepte');

    const l2 = nouvellePartie('BOS', 3);
    l2.phase = 'terminee';
    l2.proprio!.confiance = 30;
    l2.proprio!.personnalite = 'econome';
    expect(demanderFeuVertTaxe(l2).issue).toBe('refuse');
  });

  it('distinctions : top 5 des votes GM et coach', () => {
    const l = nouvellePartie('BOS', 3);
    l.awards = [
      {
        saison: l.saison,
        type: 'gm',
        votants: 100,
        votes: [
          { id: 'NYK', equipeId: 'NYK', nom: 'x', points: 1, premiers: 0, stats: '' },
          { id: 'BOS', equipeId: 'BOS', nom: 'moi', points: 1, premiers: 0, stats: '' },
        ],
      },
    ];
    expect(distinctions(l)).toEqual([{ saison: l.saison, type: 'gm', rang: 2, equipeId: 'BOS' }]);
  });
});
