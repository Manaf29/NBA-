import { describe, expect, it } from 'vitest';
import { ajustementAssistant, basculerGLeague, eligibleGLeague, entrainement, modeDuMatch } from './entrainement';
import { effectif, joueursDisponibles, nouvellePartie, simulerJours } from './saison';
import { TACTIQUE_DEFAUT } from './tactiques';

describe('entraînement, G-League et délégation', () => {
  it('les jours sans match, l’équipe s’entraîne', () => {
    const l = nouvellePartie('MEM', 11);
    simulerJours(l, 20);
    const e = entrainement(l);
    expect(e.seances).toBeGreaterThan(4);
    expect(e.seances).toBeLessThan(16);
    expect(e.charge).toBeGreaterThan(0);
  });

  it('un jeune envoyé en G-League ne joue plus en NBA', () => {
    const l = nouvellePartie('MEM', 11);
    const jeune = effectif(l, 'MEM').find((j) => eligibleGLeague(l, j))!;
    expect(jeune).toBeDefined();
    basculerGLeague(l, jeune.id);
    expect(joueursDisponibles(l, 'MEM').some((j) => j.id === jeune.id)).toBe(false);
    const veteran = effectif(l, 'MEM').find((j) => (j.experience ?? 0) > 5 && j.contrat?.type !== 'twoWay')!;
    basculerGLeague(l, veteran.id);
    expect(veteran.gLeague).toBeFalsy();
  });

  it('un bon assistant trouve le bon contre, un mauvais se trompe parfois', () => {
    const l = nouvellePartie('MEM', 11);
    // Adversaire qui shoote très mal à 3 pts.
    const adv = effectif(l, 'DET').map((j) => ({ ...j, attributs: { ...j.attributs, tir3: 55 } }));
    let bons = 0;
    let mauvais = 0;
    for (let i = 0; i < 100; i++) {
      const h1 = i / 100;
      if (ajustementAssistant(TACTIQUE_DEFAUT, adv, 88, h1, 0.9).tactique.defense === 'zone23') bons++;
      if (ajustementAssistant(TACTIQUE_DEFAUT, adv, 42, h1, 0.9).tactique.defense === 'zone23') mauvais++;
    }
    expect(bons).toBeGreaterThan(85);
    expect(mauvais).toBeLessThan(25);
    expect(modeDuMatch(l, 'x')).toBe('dirige');
  });
});
