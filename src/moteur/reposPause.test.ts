import { describe, expect, it } from 'vitest';
import { jourDeRepos } from './entrainement';

describe('repos pendant les coupures', () => {
  it('All-Star break : repos tous les jours sauf la veille de la reprise', () => {
    // Matchs les jours 10 et 17 : coupure du 11 au 16.
    const joue = (j: number) => j === 10 || j === 17 || j < 10 || j > 17;
    const plan = [11, 12, 13, 14, 15, 16].map((j) => jourDeRepos(joue, j));
    expect(plan).toEqual([true, true, true, true, true, false]);
  });
  it('en pleine saison : un seul jour off après un match quand deux jours sont libres', () => {
    const joue = (j: number) => j === 1 || j === 4;
    expect(jourDeRepos(joue, 2)).toBe(true);
    expect(jourDeRepos(joue, 3)).toBe(false);
    // un seul jour entre deux matchs : entraînement
    expect(jourDeRepos((j) => j === 1 || j === 3, 2)).toBe(false);
  });
});
