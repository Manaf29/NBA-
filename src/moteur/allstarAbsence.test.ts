import { describe, expect, it } from 'vitest';
import { absentAllStar } from './allstar';
import type { Joueur } from './types';

describe('absences au All-Star', () => {
  const j = (blessure: Joueur['blessure']) => ({ blessure }) as Joueur;
  it('ne remplace que les joueurs qui ne seront pas rétablis le jour du match', () => {
    expect(absentAllStar(j(null))).toBe(false);
    expect(absentAllStar(j({ nom: 'Entorse de la cheville', joursRestants: 1 }))).toBe(false);
    expect(absentAllStar(j({ nom: 'Repos', joursRestants: 3 }))).toBe(false);
    expect(absentAllStar(j({ nom: 'Entorse de la cheville', joursRestants: 4 }))).toBe(true);
  });
});
