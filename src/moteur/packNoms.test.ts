import { describe, expect, it } from 'vitest';
import { activerPack, lirePack, renommerPartie, type PackNoms } from './packNoms';
import { nouvellePartie } from './saison';
import { LIGUE } from './marque';
import { MEDIAS } from './recompenses';

const PACK: PackNoms = {
  format: 'front-office-pack-noms',
  version: 1,
  ligue: { nom: 'XYZ', dev: 'Ligue B' },
  equipes: { LAL: 'Angels' },
  joueurs: { 'lebrun-jaymes': 'Roi Jacques' },
  medias: { espn: 'Chaîne Test' },
};

describe('pack de noms', () => {
  it('la ligue de base a des noms proches, sans vrais noms', () => {
    const l = nouvellePartie('LAL', 1);
    expect(l.equipes.find((e) => e.id === 'LAL')!.nom).toBe('Lakerz');
    expect(l.joueurs['lebrun-jaymes'].nom).toBe('LeBrun Jaymes');
    expect(LIGUE).toBe('PBL');
  });

  it('importer un pack renomme la partie, le retirer remet les noms du jeu', () => {
    const l = nouvellePartie('LAL', 2);
    activerPack(PACK);
    expect(renommerPartie(l, PACK, null)).toBe(true);
    expect(l.equipes.find((e) => e.id === 'LAL')!.nom).toBe('Angels');
    expect(l.joueurs['lebrun-jaymes'].nom).toBe('Roi Jacques');
    expect(LIGUE).toBe('XYZ');
    expect(MEDIAS.find((m) => m.id === 'espn')!.media).toBe('Chaîne Test');
    activerPack(null);
    renommerPartie(l, null, PACK);
    expect(l.equipes.find((e) => e.id === 'LAL')!.nom).toBe('Lakerz');
    expect(l.joueurs['lebrun-jaymes'].nom).toBe('LeBrun Jaymes');
    expect(LIGUE).toBe('PBL');
    expect(MEDIAS.find((m) => m.id === 'espn')!.media).toBe('Hoop Network');
  });

  it('un nom changé à la main n’est pas écrasé', () => {
    const l = nouvellePartie('LAL', 3);
    l.joueurs['lebrun-jaymes'].nom = 'Mon Joueur';
    renommerPartie(l, PACK, null);
    expect(l.joueurs['lebrun-jaymes'].nom).toBe('Mon Joueur');
  });

  it('refuse un fichier qui n’est pas un pack', () => {
    expect(() => lirePack('{"a":1}')).toThrow();
    expect(() => lirePack('pas du json')).toThrow();
    expect(lirePack(JSON.stringify(PACK)).ligue?.nom).toBe('XYZ');
  });
});
