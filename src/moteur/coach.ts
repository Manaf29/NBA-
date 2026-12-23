import { LIGUE } from './marque';
// Ton personnage : GM et head coach (cahier des charges, section 3).
// Le passé fixe la réputation de départ ; les attributs agissent chacun sur un domaine précis du jeu.

import type { Ligue } from './saison';
import { attributCoachIA } from './coachsia';
import { bonusBienEtre } from './vieperso';

export type Passe = 'nba' | 'international' | 'assistant' | 'aucun';
export type AttributCoach = 'tactique' | 'motivation' | 'developpement' | 'negociation' | 'detection';

export interface SaisonCoach {
  saison: number;
  equipeId: string;
  v: number;
  d: number;
  /** « Champion », « Finale », « 2e tour »… */
  resultat: string;
  reputationApres: number;
}

export interface Coach {
  nom: string;
  nationalite: string;
  age: number;
  /** emoji choisi comme avatar */
  apparence: string;
  passe: Passe;
  attributs: Record<AttributCoach, number>;
  /** 0-100 : ce que pensent de toi les dirigeants (offres d'emploi) */
  reputation: number;
  /** 0-100 : ce que pensent de toi les fans et les médias */
  popularite: number;
  historique: SaisonCoach[];
  /** évolution de tes notes à chaque fin de saison */
  historiqueNotes?: import('./evolutionCoach').EvolutionCoach[];
  /** progrès pas encore transformés en point (les fractions s'accumulent) */
  progresNotes?: Record<AttributCoach, number>;
  /** réputation et popularité déjà mises au maximum une fois (demande du joueur, parties existantes) */
  notorieteMax?: boolean;
  /** réputation et popularité ramenées à 75 (correction : le joueur voulait 75, pas le maximum) */
  notoriete75?: boolean;
}

export const LIBELLE_PASSE: Record<Passe, string> = {
  nba: `Ancien joueur ${LIGUE}`,
  international: 'Ancien joueur international',
  assistant: 'Ancien assistant',
  aucun: 'Aucun passé (jeune diplômé)',
};

export const REPUTATION_PASSE: Record<Passe, number> = { nba: 62, international: 52, assistant: 46, aucun: 32 };

export const ATTRIBUTS_COACH: { cle: AttributCoach; nom: string; effet: string }[] = [
  { cle: 'tactique', nom: 'Tactique', effet: 'Qualité de jeu de ton équipe en match et ajustements de tes assistants.' },
  { cle: 'motivation', nom: 'Motivation', effet: 'Moral de tes joueurs : ils restent motivés même dans les séries de défaites.' },
  { cle: 'developpement', nom: 'Développement', effet: 'Progression de tes jeunes joueurs à chaque intersaison.' },
  { cle: 'negociation', nom: 'Négociation', effet: 'Les agents libres et les autres GM acceptent plus facilement tes offres.' },
  { cle: 'detection', nom: 'Détection de talents', effet: 'Estimations plus précises des prospects de la draft et des potentiels.' },
];

export const BASE_ATTRIBUT = 40;
export const POINTS_A_REPARTIR = 100;
export const MAX_ATTRIBUT = 90;

export const APPARENCES = ['🧔🏽', '👨🏻‍🦲', '👨🏾', '👩🏽', '🧑🏻‍🦱', '👨🏼‍🦳', '👩🏿', '🧑🏾‍🦰', '👨🏻', '🧕🏽'];

export function coachParDefaut(): Coach {
  return {
    nom: 'Coach',
    nationalite: 'FR',
    age: 45,
    apparence: APPARENCES[0],
    passe: 'assistant',
    attributs: { tactique: 70, motivation: 70, developpement: 70, negociation: 70, detection: 70 },
    reputation: REPUTATION_PASSE.assistant,
    popularite: 50,
    historique: [],
    notorieteMax: true,
    notoriete75: true,
  };
}

export function creerCoach(c: Omit<Coach, 'reputation' | 'popularite' | 'historique'>): Coach {
  const total = Object.values(c.attributs).reduce((a, b) => a + b, 0);
  if (total > BASE_ATTRIBUT * 5 + POINTS_A_REPARTIR) throw new Error('Trop de points répartis.');
  return { ...c, reputation: REPUTATION_PASSE[c.passe], popularite: c.passe === 'nba' ? 60 : 45, historique: [], notorieteMax: true, notoriete75: true };
}

/** Attribut de ton coach, ou celui du coach de l'IA (négociation et détection : 60, c'est le GM). */
export function attributCoach(ligue: Ligue, equipeId: string, cle: AttributCoach): number {
  if (equipeId !== ligue.equipeJoueur || !ligue.coach) {
    return cle === 'negociation' || cle === 'detection' ? 60 : attributCoachIA(ligue, equipeId, cle);
  }
  // Un coach épanoui transmet mieux son énergie (bien-être, vie perso).
  if (cle === 'motivation') return Math.max(0, Math.min(99, ligue.coach.attributs[cle] + bonusBienEtre(ligue)));
  return ligue.coach.attributs[cle];
}

/** Effet en match du sens tactique (petit, mais réel) : ajout à la réussite des tirs. */
export function bonusTactique(niveau: number): number {
  return (niveau - 60) * 0.0004;
}

/**
 * Bilan de fin de saison du coach : la réputation suit les résultats par rapport aux attentes
 * (prévisions des médias), les playoffs et le titre.
 */
export function bilanSaisonCoach(ligue: Ligue, resultat: string, v: number, d: number, attendu: number): void {
  const c = ligue.coach;
  if (!c) return;
  let delta = (v - attendu) / 4;
  if (resultat === 'Champion') delta += 8;
  else if (resultat === 'Finale') delta += 4;
  else if (resultat === 'Finale de conférence') delta += 2;
  else if (resultat === 'Pas de playoffs') delta -= 1;
  // Plus la réputation est haute, plus elle est dure à faire monter.
  if (delta > 0) delta *= (100 - c.reputation) / 60;
  c.reputation = Math.max(0, Math.min(100, Math.round(c.reputation + delta)));
  const image = ligue.staff?.find((m) => m.role === 'marketing')?.directive === 'image' ? 2 : 0;
  c.popularite = Math.max(0, Math.min(100, Math.round(c.popularite + delta * 1.2 + (v > d ? 1 : -1) + image)));
  c.historique.push({ saison: ligue.saison, equipeId: ligue.equipeJoueur, v, d, resultat, reputationApres: c.reputation });
  c.age++;
}

export function libelleReputation(r: number): string {
  if (r >= 90) return 'Légende';
  if (r >= 75) return 'Coach de renom';
  if (r >= 60) return 'Respecté';
  if (r >= 45) return 'Confirmé';
  if (r >= 30) return 'Prometteur';
  return 'Inconnu';
}
