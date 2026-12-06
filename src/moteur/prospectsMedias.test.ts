import { describe, expect, it } from 'vitest';
import { classeDraft } from './draft';
import { buzzProspect, rangsProspect } from './prospectsMedias';
import { coupEnvoi, nouvellePartie, simulerJours } from './saison';

describe('les prospects dans les médias', () => {
  it('toute la classe est suivie, le big board bouge et les plus chauds font parler d’eux', async () => {
    const l = nouvellePartie('BOS', 7);
    coupEnvoi(l);
    for (let k = 0; k < 9; k++) {
      simulerJours(l, 10);
      await new Promise((r) => setTimeout(r, 0));
    }
    const c = classeDraft(l);
    expect(c.prospects.length).toBeGreaterThanOrEqual(75);
    const n1 = c.prospects.find((p) => p.rangExperts === 1)!;
    expect(rangsProspect(c, n1.joueur.id).length).toBeGreaterThan(8);
    const b1 = buzzProspect(l, c, n1);
    const b40 = buzzProspect(l, c, c.prospects.find((p) => p.rangExperts === 40)!);
    expect(b1).toBeGreaterThan(b40);
    expect(b1).toBeLessThanOrEqual(100);
    const ids = new Set(c.prospects.map((p) => p.joueur.id));
    const articles = (l.actualites ?? []).filter((a) => a.joueurs.some((id) => ids.has(id)));
    // On en parle de temps en temps, pas toutes les semaines.
    expect(articles.length).toBeGreaterThanOrEqual(2);
    expect(articles.length).toBeLessThanOrEqual(8);
    expect(articles.some((a) => a.titre.startsWith('Mock draft'))).toBe(true);
  }, 120000);
});
