import { describe, expect, it } from 'vitest';
import { scoreMvp, type MoyennesMvp } from './mvp';

const m = (pts: number, reb: number, ast: number, tsPct: number, min = 34): MoyennesMvp => ({ pts, reb, ast, tsPct, min, stl: 1, blk: 0.5, tov: 2 });

describe('course au MVP', () => {
  it('un joueur de complément très adroit dans la meilleure équipe reste loin des vraies stars', () => {
    const complement = scoreMvp({ ...m(11, 8.6, 1.3, 0.763, 28), blk: 2.5, tov: 1 }, 26 / 27, 1);
    expect(complement).toBeLessThan(0.6 * scoreMvp(m(25.6, 7.5, 4.2, 0.62), 20 / 27, 3));
    expect(complement).toBeLessThan(scoreMvp(m(14, 2.9, 10.8, 0.655), 26 / 27, 1));
  });
  it('à stats égales, le bilan de l’équipe départage', () => {
    expect(scoreMvp(m(27, 8, 7, 0.61), 0.7, 2)).toBeGreaterThan(scoreMvp(m(27, 8, 7, 0.61), 0.45, 9));
  });
});
