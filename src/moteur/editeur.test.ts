import { describe, expect, it } from 'vitest';
import { chargerJoueurs } from './donnees';
import { ajustementDe, appliquerAjustement, fixerAttribut, fixerGeneral, fixerPotentiel, generalCalcule } from './editeur';
import { ARCHETYPES, archetypeAuto, profilJoueur } from './profils';
import { nouvellePartie } from './saison';

const parId = (id: string) => chargerJoueurs().find((j) => j.id === id)!;

describe('éditeur de notes', () => {
  it('fixer la note générale fait bouger les attributs de jeu', () => {
    const j = parId('yannis-antetokoumbo');
    const avant = { ...j.attributs };
    const cible = j.general + 4;
    fixerGeneral(j, cible);
    expect(j.general).toBe(cible);
    expect(generalCalcule(j)).toBe(cible);
    expect(j.attributs.finition).toBeGreaterThan(avant.finition);
    expect(j.attributs.endurance).toBe(avant.endurance);
    expect(j.potentiel).toBeGreaterThanOrEqual(j.general);
  });

  it('les notes restent entre 25 et 99', () => {
    const j = parId('stefan-kurry');
    fixerAttribut(j, 'tir3', 150);
    expect(j.attributs.tir3).toBe(99);
    fixerPotentiel(j, 10);
    expect(j.potentiel).toBe(j.general);
  });

  it('une note sans les attributs reste fixée à la main', () => {
    const j = parId('joel-embid');
    fixerGeneral(j, 90, false);
    expect(j.general).toBe(90);
    expect(j.generalManuel).toBe(true);
  });

  it('un ajustement se retrouve à l’identique dans une nouvelle partie', () => {
    const origine = parId('cooper-flagge');
    const j = parId('cooper-flagge');
    fixerGeneral(j, 85);
    fixerPotentiel(j, 97);
    j.archetype = 'Ailier polyvalent';
    const aj = ajustementDe(j, origine)!;
    const ligue = nouvellePartie('DAL', 1, { 'cooper-flagge': aj });
    const k = ligue.joueurs['cooper-flagge'];
    expect(k.general).toBe(85);
    expect(k.potentiel).toBe(97);
    expect(k.archetype).toBe('Ailier polyvalent');
    expect(k.attributs).toEqual(j.attributs);
    const copie = parId('cooper-flagge');
    appliquerAjustement(copie, aj);
    expect(copie.general).toBe(85);
  });
});

describe('profils de joueurs', () => {
  it('chaque joueur a un archétype connu et une description', () => {
    for (const j of chargerJoueurs()) {
      const p = profilJoueur(j);
      expect(ARCHETYPES).toContain(p.archetype);
      expect(p.description.length).toBeGreaterThan(20);
    }
  });

  it('les profils collent aux joueurs connus', () => {
    expect(profilJoueur(parId('nikolai-jokovic')).etiquettes).toContain('Playmaker');
    expect(profilJoueur(parId('rudy-gobbert')).style).toBe('Défensif');
    expect(['Shooteur d’élite', 'Meneur scoreur', 'Scoreur']).toContain(archetypeAuto(parId('stefan-kurry')));
    expect(['Protecteur de cercle', 'Rebondeur']).toContain(archetypeAuto(parId('rudy-gobbert')));
  });

  it('les archétypes sont variés dans la ligue', () => {
    const compte = new Map<string, number>();
    for (const j of chargerJoueurs()) compte.set(archetypeAuto(j), (compte.get(archetypeAuto(j)) ?? 0) + 1);
    expect(compte.size).toBeGreaterThanOrEqual(11);
    for (const n of compte.values()) expect(n).toBeLessThan(180);
  });
});
