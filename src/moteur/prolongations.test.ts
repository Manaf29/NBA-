import { describe, expect, it } from 'vitest';
import { Aleatoire } from './rng';
import { avancerContrats, finsDeContrat } from './intersaison';
import { demandeProlongation, maxProlongation, prolongationImpossible, proposerProlongation } from './prolongations';
import { nouvellePartie } from './saison';

describe('prolongations de contrat', () => {
  it('négocier, refuser puis signer ; le nouveau contrat démarre à la fin de l’ancien', () => {
    const l = nouvellePartie('BOS', 11);
    const j = Object.values(l.joueurs).find((x) => x.equipeId === 'BOS' && x.contrat && x.contrat.type !== 'twoWay' && x.general >= 72)!;
    j.contrat!.annees = 4;
    expect(prolongationImpossible(l, j)).toMatch(/Trop tôt/);
    j.contrat!.annees = 1;
    j.moral = 70;
    delete j.demandeTransfert;
    expect(prolongationImpossible(l, j)).toBeNull();
    const d = demandeProlongation(l, j);
    // Offre ridicule : refus, l'agent donne un ordre de prix
    const r1 = proposerProlongation(l, j.id, d.salaire * 0.5, d.annees);
    expect(r1.ok).toBe(false);
    expect(r1.message).toMatch(/refuse/);
    // Offre généreuse : il signe
    const r2 = proposerProlongation(l, j.id, Math.min(d.salaire * 1.15, maxProlongation(l, j)), d.annees);
    expect(r2.ok).toBe(true);
    expect(j.contrat!.prolongation?.annees).toBe(d.annees);
    // Fin du contrat actuel : le joueur reste avec son nouveau contrat
    avancerContrats(l);
    finsDeContrat(l, new Aleatoire(1));
    expect(j.equipeId).toBe('BOS');
    expect(j.contrat!.annees).toBe(d.annees);
    expect(j.contrat!.prolongation).toBeUndefined();
  });

  it('trois refus : il coupe la discussion un mois', () => {
    const l = nouvellePartie('BOS', 12);
    const j = Object.values(l.joueurs).find((x) => x.equipeId === 'BOS' && x.contrat && x.contrat.type !== 'twoWay')!;
    j.contrat!.annees = 2;
    delete j.demandeTransfert;
    const bas = demandeProlongation(l, j).salaire * 0.4;
    for (let i = 0; i < 3; i++) proposerProlongation(l, j.id, Math.max(bas, 2e6), 3);
    expect(prolongationImpossible(l, j)).toMatch(/ne veut plus en parler/);
    l.jour += 31;
    expect(prolongationImpossible(l, j)).toBeNull();
  });
});
