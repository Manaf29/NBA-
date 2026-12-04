import { describe, expect, it } from 'vitest';
import { historiqueEquipe, trophees, visionClub } from './historiqueEquipe';
import { nouvellePartie, simulerJours } from './saison';

describe('historique et trophées des équipes', () => {
  it('les vrais titres, puis une saison archivée avec rang, division et playoffs', async () => {
    const l = nouvellePartie('DEN', 2024);
    expect(trophees(l, 'BOS').nba.filter((t) => t.reel)).toHaveLength(18);
    expect(trophees(l, 'LAL').nba.filter((t) => t.reel)).toHaveLength(17);
    expect(trophees(l, 'OKC').nba.find((t) => t.saison === 1979)?.ancienNom).toBe('Seattle SuperSonics');
    expect(visionClub(l, 'BOS').vision.length).toBeGreaterThan(5);
    // Par tranches : Vitest garde la main sur les machines lentes.
    for (let k = 0; k < 20; k++) {
      simulerJours(l, 20);
      await new Promise((r) => setTimeout(r, 0));
    }
    expect(l.phase).toBe('terminee');
    const champion = l.palmares[0].champion;
    const h = historiqueEquipe(l, champion);
    expect(h[0].resultat).toBe('Champion');
    expect(h[0].rang).toBeGreaterThanOrEqual(1);
    expect(trophees(l, champion).nba.some((t) => t.saison === l.saison && !t.reel)).toBe(true);
    expect(trophees(l, champion).conference).toContain(l.saison);
    // Une équipe championne de division par division.
    const divisions = new Set(l.equipes.map((e) => e.division));
    const champsDiv = l.equipes.filter((e) => historiqueEquipe(l, e.id)[0]?.champDivision);
    expect(champsDiv).toHaveLength(divisions.size);
  }, 120000);
});
