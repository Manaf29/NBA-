import { LIGUE, LIGUE_DEV } from './marque';
import { describe, expect, it } from 'vitest';
import { ajustementAssistant, basculerGLeague, eligibleGLeague, entrainement, jourDeRepos, modeDuMatch } from './entrainement';
import { effectif, joueursDisponibles, nouvellePartie, simulerJours } from './saison';
import { TACTIQUE_DEFAUT } from './tactiques';

describe(`entraînement, ${LIGUE_DEV} et délégation`, () => {
  it('les jours sans match, l’équipe s’entraîne', () => {
    const l = nouvellePartie('MEM', 11);
    simulerJours(l, 20);
    const e = entrainement(l);
    expect(e.seances).toBeGreaterThan(4);
    expect(e.seances).toBeLessThan(16);
    expect(e.charge).toBeGreaterThan(0);
  });

  it(`un jeune envoyé en ${LIGUE_DEV} ne joue plus en ${LIGUE}`, () => {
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

describe('jours off', () => {
  it('jour off au lendemain d’un match quand deux jours sans match suivent, sinon entraînement', () => {
    const matchs = new Set([0, 1, 3, 6]);
    const joue = (j: number) => matchs.has(j);
    expect(jourDeRepos(joue, 2)).toBe(false); // un seul jour entre deux matchs : entraînement
    expect(jourDeRepos(joue, 4)).toBe(true); // lendemain de match, coupure de 2 jours : off
    expect(jourDeRepos(joue, 5)).toBe(false); // veille de match : entraînement
  });
});
