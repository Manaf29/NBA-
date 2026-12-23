import { describe, expect, it } from 'vitest';
import { intronisations, palmaresComplet, scoreHof } from './halloffame';
import { nouvellePartie } from './saison';

describe('Hall of Fame', () => {
  it('le palmarès réel compte : LeBron est élu 3 saisons après sa retraite, pas un joueur de rotation', () => {
    const l = nouvellePartie('BOS', 5);
    expect(palmaresComplet(l, 'lebrun-jaymes').mvp).toBe(4);
    expect(scoreHof(palmaresComplet(l, 'lebrun-jaymes'))).toBeGreaterThan(scoreHof(palmaresComplet(l, 'al-horforde')));
    l.retraites.push({ joueurId: 'lebrun-jaymes', nom: 'LeBrun Jaymes', saison: 2027, age: 42, equipeId: 'LAL', general: 80 });
    l.retraites.push({ joueurId: 'mike-connely', nom: 'Mike Connely', saison: 2027, age: 39, equipeId: 'MIN', general: 68 });
    l.saison = 2029;
    expect(intronisations(l).candidats.some((c) => c.elu)).toBe(false); // trop tôt
    l.saison = 2030;
    const s = intronisations(l);
    expect(s.candidats.find((c) => c.joueurId === 'lebrun-jaymes')!.elu).toBe(true);
    expect(s.candidats.find((c) => c.joueurId === 'mike-connely')?.elu ?? false).toBe(false);
    expect(l.hallOfFame!.map((h) => h.joueurId)).toEqual(['lebrun-jaymes']);
  });
});
