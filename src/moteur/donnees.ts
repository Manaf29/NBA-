// Chargement des données JSON (équipes et joueurs) et création des joueurs du jeu.

import equipesJson from '../data/equipes.json';
import joueursJson from '../data/joueurs.json';
import ajustementsJson from '../data/ajustements.json';
import { appliquerAjustement, type Ajustements } from './editeur';
import { contratInitial } from './contrats';
import { calculerAttributs, calculerGeneral, calculerPotentiel, calculerTendances, echelle, noteBruteGenerale } from './notes';
import type { Equipe, Joueur, JoueurSource } from './types';

const ATTRIBUTS_TECHNIQUES = [
  'tir3',
  'miDistance',
  'finition',
  'lancerFranc',
  'passe',
  'dribble',
  'defExt',
  'defInt',
  'interception',
  'contre',
  'rebond',
  'qi',
] as const;

export const EQUIPES_SOURCE = equipesJson as Equipe[];
export const JOUEURS_SOURCE = joueursJson as JoueurSource[];

export function creerJoueur(src: JoueurSource): Joueur {
  const attributs = calculerAttributs(src);
  const general = calculerGeneral(src, attributs);
  const potentiel = calculerPotentiel(src, general, attributs);
  // Rookie noté au-dessus de ses premières stats (rang de draft) : ses attributs de jeu suivent en partie,
  // pour qu'il joue à peu près comme sa note sur le terrain (sinon il prendrait des minutes sans les assumer).
  const ecart = general - echelle(noteBruteGenerale(src, attributs));
  if (src.rookie && ecart > 0) {
    for (const c of ATTRIBUTS_TECHNIQUES) attributs[c] = Math.min(99, Math.round(attributs[c] + ecart * 0.6));
  }
  return {
    id: src.id,
    nom: src.nom,
    poste: src.poste,
    age: src.age,
    taille: src.taille,
    equipeId: src.equipe,
    attributs,
    general,
    potentiel,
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
    contrat: contratInitial({ id: src.id, age: src.age, salaire: src.salaire, experience: src.experience, draft: src.draft, rookie: src.rookie }),
  };
}

/**
 * Notes revues à la main (attributs, potentiel), appliquées par défaut à toutes les nouvelles parties,
 * par-dessus les notes calculées depuis les stats. Fichier exporté depuis l'éditeur de notes.
 */
export const AJUSTEMENTS_DEFAUT = ajustementsJson as Ajustements;

export function chargerJoueurs(): Joueur[] {
  return JOUEURS_SOURCE.map((s) => {
    const j = creerJoueur(s);
    const aj = AJUSTEMENTS_DEFAUT[j.id];
    if (aj) appliquerAjustement(j, aj);
    return j;
  });
}
