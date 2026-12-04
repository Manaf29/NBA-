import { describe, expect, it } from 'vitest';
import { ordonnerParPoste } from './pages/TactiqueVue';

describe('terrain', () => {
  it('chaque titulaire est placé à son poste, quel que soit l’ordre de départ', () => {
    const j = (id: string, poste: string, general = 70) => ({ id, nom: id, poste, general });
    const joueurs = [j('pivot', 'C'), j('meneur', 'PG'), j('ailier', 'SF'), j('arriere', 'SG'), j('fort', 'PF')];
    expect(ordonnerParPoste(['pivot', 'meneur', 'ailier', 'arriere', 'fort'], joueurs)).toEqual(['meneur', 'arriere', 'ailier', 'fort', 'pivot']);
  });
});
