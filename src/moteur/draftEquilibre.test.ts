import { describe, expect, it } from 'vitest';
import { conseilTactique } from './conseilTactique';
import { POTENTIEL_MAX_ROOKIE, genererClasse, reequilibrerProspects } from './draft';
import { Aleatoire } from './rng';
import { nouvellePartie } from './saison';

const ligue = nouvellePartie('BOS', 2024);

describe('équilibre des classes de draft', () => {
  it('aucun rookie au-dessus de 95 de potentiel, les 80+ et les 90 de potentiel restent rares', () => {
    let rookies80 = 0;
    let pot90 = 0;
    const N = 40;
    for (let k = 0; k < N; k++) {
      const c = genererClasse(ligue, new Aleatoire(k * 7919 + 3)).map((p) => p.joueur);
      for (const j of c) expect(j.potentiel).toBeLessThanOrEqual(POTENTIEL_MAX_ROOKIE);
      rookies80 += c.filter((j) => j.general >= 80).length;
      pot90 += c.filter((j) => j.potentiel >= 90).length;
    }
    expect(rookies80 / N).toBeLessThan(0.6);
    expect(pot90 / N).toBeLessThan(0.5);
  });

  it('corrige une classe trop forte d’une ancienne sauvegarde', () => {
    const c = genererClasse(ligue, new Aleatoire(11));
    c[0].joueur.general = 82;
    c[0].joueur.potentiel = 98;
    reequilibrerProspects(c);
    expect(c[0].joueur.general).toBeLessThan(82);
    expect(c[0].joueur.potentiel).toBeLessThanOrEqual(POTENTIEL_MAX_ROOKIE);
  });
});

describe('conseil tactique de l’assistant', () => {
  it('donne un réglage et une explication pour chaque domaine', () => {
    const adv = ligue.equipes.find((e) => e.id !== ligue.equipeJoueur)!.id;
    const c = conseilTactique(ligue, adv);
    const reglages = c.raisons.map((r) => r.reglage);
    for (const r of ['rythme', 'attaque', 'volume3', 'defense'] as const) expect(reglages).toContain(r);
    expect(c.raisons.every((r) => r.texte.length > 20)).toBe(true);
  });
});
