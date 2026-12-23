import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { chargerJoueurs, JOUEURS_SOURCE, EQUIPES_SOURCE } from './donnees';
import { ATTRIBUTS } from './notes';

const joueurs = chargerJoueurs();
const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const parNom = (nom: string) => joueurs.find((j) => sansAccents(j.nom) === nom)!;

describe('données', () => {
  it(`contient les 30 équipes ${LIGUE}, 15 par conférence`, () => {
    expect(EQUIPES_SOURCE).toHaveLength(30);
    expect(EQUIPES_SOURCE.filter((e) => e.conference === 'Est')).toHaveLength(15);
    expect(new Set(EQUIPES_SOURCE.map((e) => e.division)).size).toBe(6);
  });

  it('chaque équipe a un effectif complet et chaque joueur une équipe valide', () => {
    const ids = new Set(EQUIPES_SOURCE.map((e) => e.id));
    for (const j of JOUEURS_SOURCE) expect(ids.has(j.equipe)).toBe(true);
    for (const e of EQUIPES_SOURCE) {
      const n = JOUEURS_SOURCE.filter((j) => j.equipe === e.id).length;
      expect(n).toBeGreaterThanOrEqual(12);
      expect(n).toBeLessThanOrEqual(20);
    }
  });

  it('les identifiants de joueurs sont uniques', () => {
    expect(new Set(JOUEURS_SOURCE.map((j) => j.id)).size).toBe(JOUEURS_SOURCE.length);
  });
});

describe('notes', () => {
  it('toutes les notes sont sur 99 et les 20 attributs sont présents', () => {
    expect(ATTRIBUTS).toHaveLength(20);
    for (const j of joueurs) {
      expect(j.general).toBeGreaterThanOrEqual(35);
      expect(j.general).toBeLessThanOrEqual(99);
      expect(j.potentiel).toBeGreaterThanOrEqual(j.general);
      for (const { cle } of ATTRIBUTS) {
        expect(j.attributs[cle]).toBeGreaterThanOrEqual(25);
        expect(j.attributs[cle]).toBeLessThanOrEqual(99);
      }
    }
  });

  it('les superstars sont au-dessus des joueurs de rotation', () => {
    for (const star of ['Nikolai Jokovic', 'Shay Gilgeous-Alexandar', 'Viktor Wembanyamo', 'Luka Donchic', 'Yannis Antetokoumbo']) {
      expect(parNom(star).general).toBeGreaterThanOrEqual(88);
    }
    expect(parNom('Sam Hauzer').general).toBeLessThan(80);
  });

  it('les attributs reflètent le profil du joueur', () => {
    expect(parNom('Stefan Kurry').attributs.tir3).toBeGreaterThan(85);
    expect(parNom('Rudy Gobbert').attributs.tir3).toBeLessThan(45);
    expect(parNom('Rudy Gobbert').attributs.rebond).toBeGreaterThan(parNom('Stefan Kurry').attributs.rebond + 20);
    expect(parNom('Viktor Wembanyamo').attributs.contre).toBeGreaterThanOrEqual(75);
    expect(parNom('Tyrese Halliburton').attributs.passe).toBeGreaterThan(parNom('Zach Eday').attributs.passe + 30);
  });

  it('les jeunes ont un potentiel supérieur à leur note actuelle', () => {
    expect(parNom('Cooper Flagge').potentiel).toBeGreaterThan(parNom('Cooper Flagge').general + 8);
    expect(parNom('LeBrun Jaymes').potentiel).toBe(parNom('LeBrun Jaymes').general);
  });

  it('la médiane de la ligue reste dans une zone crédible', () => {
    const tri = joueurs.map((j) => j.general).sort((a, b) => a - b);
    const mediane = tri[Math.floor(tri.length / 2)];
    expect(mediane).toBeGreaterThanOrEqual(58);
    expect(mediane).toBeLessThanOrEqual(72);
  });
});
