import { describe, expect, it } from 'vitest';
import { intronisations, palmaresComplet, scoreHof } from './halloffame';
import { nouvellePartie } from './saison';

describe('Hall of Fame', () => {
  it('le palmarès réel compte : LeBron est élu 3 saisons après sa retraite, pas un joueur de rotation', () => {
    const l = nouvellePartie('BOS', 5);
    expect(palmaresComplet(l, 'lebron-james').mvp).toBe(4);
    expect(scoreHof(palmaresComplet(l, 'lebron-james'))).toBeGreaterThan(scoreHof(palmaresComplet(l, 'al-horford')));
    l.retraites.push({ joueurId: 'lebron-james', nom: 'LeBron James', saison: 2027, age: 42, equipeId: 'LAL', general: 80 });
    l.retraites.push({ joueurId: 'mike-conley', nom: 'Mike Conley', saison: 2027, age: 39, equipeId: 'MIN', general: 68 });
    l.saison = 2029;
    expect(intronisations(l).candidats.some((c) => c.elu)).toBe(false); // trop tôt
    l.saison = 2030;
    const s = intronisations(l);
    expect(s.candidats.find((c) => c.joueurId === 'lebron-james')!.elu).toBe(true);
    expect(s.candidats.find((c) => c.joueurId === 'mike-conley')?.elu ?? false).toBe(false);
    expect(l.hallOfFame!.map((h) => h.joueurId)).toEqual(['lebron-james']);
  });
});
