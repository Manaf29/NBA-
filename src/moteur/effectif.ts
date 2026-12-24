// Tri de ton effectif : couper, passer en two-way, envoyer dans l'équipe de développement sans contrat pro,
// et re-signer ensuite en two-way. Chaque fonction renvoie la raison d'un refus, ou null si c'est fait.

import { LIGUE_DEV } from './marque';
import { contratGaranti, seuilsCap } from './contrats';
import { AGENT_LIBRE, affilieA, couper, noter, sousTwoWay } from './intersaison';
import { demandeInitiale } from './freeagency';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export const TWO_WAY_MAX = 3;
/** En dessous, une équipe ne peut plus aligner une rotation. */
const EFFECTIF_PLANCHER = 12;

const nomClub = (ligue: Ligue) => ligue.equipes.find((e) => e.id === ligue.equipeJoueur)?.nom ?? '';
const estAMoi = (ligue: Ligue, j: Joueur | undefined): j is Joueur => !!j && j.equipeId === ligue.equipeJoueur && !!j.contrat;
const periodeOuverte = (ligue: Ligue) => ligue.mode !== 'commissaire' && (ligue.phase === 'saison' || ligue.phase === 'intersaison');
const jeune = (j: Joueur) => (j.experience ?? 0) <= 3;

/** Mes contrats standard, du moins utile au plus utile. */
export function contratsATrier(ligue: Ligue): Joueur[] {
  return Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === ligue.equipeJoueur && j.contrat?.type !== 'twoWay')
    .sort((a, b) => a.general - b.general);
}

/** Mes joueurs en équipe de développement sans contrat pro. */
export function mesAffilies(ligue: Ligue): Joueur[] {
  return Object.values(ligue.joueurs)
    .filter((j) => affilieA(ligue, j) === ligue.equipeJoueur)
    .sort((a, b) => b.general - a.general);
}

export function coupeImpossible(ligue: Ligue, j: Joueur): string | null {
  if (!estAMoi(ligue, j)) return 'Ce joueur n’est pas dans ton équipe.';
  if (!periodeOuverte(ligue)) return 'On ne coupe pas de joueur à ce moment de la saison.';
  if (j.contrat!.type !== 'twoWay' && contratsATrier(ligue).length <= EFFECTIF_PLANCHER) return `Il te faut au moins ${EFFECTIF_PLANCHER} joueurs.`;
  return null;
}

/** Pendant la free agency, il rejoint les agents libres avec ses exigences. */
function mettreSurLeMarche(ligue: Ligue, j: Joueur): void {
  if (ligue.freeAgency) ligue.freeAgency.demandes[j.id] = demandeInitiale(j, ligue.saison);
}

/** Je coupe un joueur : il devient agent libre. */
export function couperJoueur(ligue: Ligue, joueurId: string): string | null {
  const j = ligue.joueurs[joueurId];
  const raison = coupeImpossible(ligue, j);
  if (raison) return raison;
  couper(ligue, j);
  mettreSurLeMarche(ligue, j);
  return null;
}

export function developpementImpossible(ligue: Ligue, j: Joueur): string | null {
  const raison = coupeImpossible(ligue, j);
  if (raison) return raison;
  if (j.contrat!.type !== 'twoWay' && !jeune(j)) return 'Réservé aux two-way et aux joueurs de 3 saisons ou moins.';
  if (contratGaranti(j.contrat!, ligue.saison)) return 'Son contrat est garanti : il ne peut pas partir sans contrat en équipe de développement.';
  return null;
}

/** Il quitte l'équipe pro (plus de contrat) mais joue dans ton équipe de développement jusqu'à la fin de la saison. */
export function envoyerDeveloppement(ligue: Ligue, joueurId: string): string | null {
  const j = ligue.joueurs[joueurId];
  const raison = developpementImpossible(ligue, j);
  if (raison) return raison;
  couper(ligue, j, `${j.nom} quitte l’effectif des ${nomClub(ligue)} et rejoint leur équipe de ${LIGUE_DEV}, sans contrat pro.`);
  mettreSurLeMarche(ligue, j);
  j.affilie = { equipeId: ligue.equipeJoueur, saison: ligue.saison };
  return null;
}

export function twoWayImpossible(ligue: Ligue, j: Joueur): string | null {
  if (!j || !periodeOuverte(ligue)) return 'Les contrats two-way se signent l’été et pendant la saison régulière.';
  const aMoi = estAMoi(ligue, j);
  if (!aMoi && affilieA(ligue, j) !== ligue.equipeJoueur) return 'Ce joueur n’est pas dans ton équipe de développement.';
  if (j.contrat?.type === 'twoWay') return 'Il est déjà en two-way.';
  if (!jeune(j)) return 'Le two-way est réservé aux joueurs de 3 saisons ou moins.';
  if (aMoi && contratGaranti(j.contrat!, ligue.saison)) return 'Son contrat est garanti : il ne peut pas passer en two-way.';
  if (aMoi && contratsATrier(ligue).length <= EFFECTIF_PLANCHER) return `Il te faut au moins ${EFFECTIF_PLANCHER} joueurs.`;
  if (sousTwoWay(ligue, ligue.equipeJoueur) >= TWO_WAY_MAX) return `Tes ${TWO_WAY_MAX} places two-way sont prises.`;
  return null;
}

/** Un petit contrat passe en two-way, ou un joueur de ton équipe de développement re-signe en two-way. */
export function signerTwoWay(ligue: Ligue, joueurId: string): string | null {
  const j = ligue.joueurs[joueurId];
  const raison = twoWayImpossible(ligue, j);
  if (raison) return raison;
  const salaire = seuilsCap(ligue.saison).twoWay;
  if (j.equipeId === AGENT_LIBRE) j.moral = Math.max(j.moral, 65);
  j.equipeId = ligue.equipeJoueur;
  j.contrat = { salaire, annees: 1, type: 'twoWay' };
  delete j.affilie;
  delete j.droitsBird;
  if (ligue.freeAgency) {
    delete ligue.freeAgency.demandes[j.id];
    ligue.freeAgency.offres = ligue.freeAgency.offres.filter((o) => o.joueurId !== j.id);
  }
  noter(ligue, {
    type: 'signature',
    joueurId: j.id,
    nom: j.nom,
    equipeId: ligue.equipeJoueur,
    salaire,
    annees: 1,
    texte: `${j.nom} signe un contrat two-way chez les ${nomClub(ligue)}.`,
  });
  return null;
}
