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

describe('options de contrat', () => {
  it('prolongation avec option, option joueur refusée par un joueur sous-payé, option équipe refusée par moi', async () => {
    const { optionsDeContrat } = await import('./intersaison');
    const { deciderOptionEquipe } = await import('./prolongations');
    const l = nouvellePartie('BOS', 13);
    const mes = Object.values(l.joueurs).filter((x) => x.equipeId === 'BOS' && x.contrat && x.contrat.type !== 'twoWay' && x.age < 33);
    // 1) prolongation de 3 ans avec option joueur : l'option est posée sur le nouveau contrat
    const a = mes[0];
    a.contrat!.annees = 1;
    delete a.demandeTransfert;
    const d = demandeProlongation(l, a);
    expect(proposerProlongation(l, a.id, d.salaire, 1, 'joueur').ok).toBe(false); // option : 2 ans minimum
    const r = proposerProlongation(l, a.id, Math.min(d.salaire * 1.1, maxProlongation(l, a)), 3, 'joueur');
    expect(r.ok).toBe(true);
    // 2) option joueur : il est très sous-payé, il la refuse
    const b = mes[1];
    b.contrat = { salaire: 2e6, annees: 2, type: 'standard', option: 'joueur' };
    // 3) option équipe : je la refuse
    const c = mes[2];
    c.contrat = { salaire: 5e6, annees: 2, type: 'standard', option: 'equipe' };
    deciderOptionEquipe(l, c.id, 'refusee');
    avancerContrats(l);
    optionsDeContrat(l);
    finsDeContrat(l, new Aleatoire(2));
    expect(a.contrat?.option).toBe('joueur');
    expect(a.contrat?.annees).toBe(3);
    expect(b.equipeId).toBe('FA');
    expect(b.droitsBird).toBe('BOS');
    expect(c.equipeId).toBe('FA');
  });
});
