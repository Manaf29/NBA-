// Chargement des données JSON (équipes et joueurs) et création des joueurs du jeu.

import equipesJson from '../data/equipes.json';
import joueursJson from '../data/joueurs.json';
import { calculerAttributs, calculerGeneral, calculerPotentiel, calculerTendances } from './notes';
import type { Equipe, Joueur, JoueurSource } from './types';

export const EQUIPES_SOURCE = equipesJson as Equipe[];
export const JOUEURS_SOURCE = joueursJson as JoueurSource[];

export function creerJoueur(src: JoueurSource): Joueur {
  const attributs = calculerAttributs(src);
  const general = calculerGeneral(src, attributs);
  return {
    id: src.id,
    nom: src.nom,
    poste: src.poste,
    age: src.age,
    taille: src.taille,
    equipeId: src.equipe,
    attributs,
    general,
    potentiel: calculerPotentiel(src, general, attributs.ethique),
    tendances: calculerTendances(src),
    forme: 0,
    moral: 60,
    blessure: null,
    reference: src.stats,
    ...(src.profil ? { profil: src.profil } : {}),
    ...(src.rookie ? { rookie: true } : {}),
    ...(src.experience !== undefined ? { experience: src.experience } : {}),
    ...(src.draft ? { draft: src.draft } : {}),
    ...(src.pays ? { pays: src.pays } : {}),
    ...(src.formation ? { formation: src.formation } : {}),
    ...(src.salaire ? { salaire: src.salaire } : {}),
  };
}

export function chargerJoueurs(): Joueur[] {
  return JOUEURS_SOURCE.map(creerJoueur);
}
