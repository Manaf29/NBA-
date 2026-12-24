// Free agency avec négociation. Chaque agent libre a une demande (salaire, durée) et une personnalité :
// l'argent, l'ambition (jouer pour gagner), le temps de jeu, le marché et la fidélité comptent.
// Les offres de l'IA et les tiennes sont jugées avec exactement la même règle.

import { EFFECTIF_MAX, masseCoupes, masseSalariale, seuilsCap, valeurMarche, type Contrat } from './contrats';
import { AGENT_LIBRE, malusAffilie, nouveauContrat } from './intersaison';
import { noteEquipe } from './notes';
import { attributCoach } from './coach';
import { Aleatoire, bruitStable, hacher } from './rng';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export type Role = 'titulaire' | 'rotation' | 'banc';

export const LIBELLE_ROLE: Record<Role, string> = { titulaire: 'Titulaire', rotation: 'Rotation', banc: 'Fin de banc' };

export interface OffreFA {
  joueurId: string;
  equipeId: string;
  salaire: number;
  annees: number;
  option?: 'joueur' | 'equipe';
  role: Role;
  jour: number;
}

export interface Demande {
  salaire: number;
  annees: number;
}

export interface EtatFreeAgency {
  saison: number;
  jour: number;
  jourMax: number;
  offres: OffreFA[];
  demandes: Record<string, Demande>;
  /** équipes ayant déjà utilisé leur mid-level exception cet été */
  mleUtilisee: string[];
  termine: boolean;
}

export interface Personnalite {
  /** 0-1 : importance de l'argent */
  argent: number;
  /** 0-1 : envie de jouer pour gagner */
  ambition: number;
  /** 0-1 : attachement à son ancienne équipe */
  fidelite: number;
}

/** Grands marchés : un petit plus pour attirer les joueurs. */
const GRANDS_MARCHES = new Set(['LAL', 'LAC', 'NYK', 'BKN', 'GSW', 'MIA', 'CHI', 'BOS', 'PHI', 'DAL', 'HOU', 'TOR']);
export const EFFECTIF_MAX_FA = EFFECTIF_MAX;
/** Avant le coup d'envoi, tu peux signer au-delà de 16 contrats (comme en vrai l'été) : tu tries ensuite. */
export const EFFECTIF_MAX_ETE = 21;

/** Nombre de contrats jusqu'auquel ce club peut encore signer aujourd'hui. */
export function limiteContrats(ligue: Ligue, equipeId: string): number {
  const avantCoupEnvoi = ligue.phase === 'intersaison' || (ligue.phase === 'saison' && ligue.preparation?.saison === ligue.saison);
  return equipeId === ligue.equipeJoueur && avantCoupEnvoi ? EFFECTIF_MAX_ETE : EFFECTIF_MAX_FA;
}

export function personnalite(j: Pick<Joueur, 'id'>): Personnalite {
  const u = (sel: string) => (bruitStable(j.id, sel) + 1) / 2;
  return { argent: u('argent'), ambition: u('ambition'), fidelite: u('fidelite') };
}

export function libellePersonnalite(p: Personnalite): string[] {
  const t: string[] = [];
  if (p.argent > 0.7) t.push("Veut l'argent");
  if (p.ambition > 0.7) t.push('Veut gagner une bague');
  if (p.fidelite > 0.7) t.push('Fidèle');
  if (!t.length) t.push('Équilibré');
  return t;
}

function dureeIdeale(age: number): number {
  return age <= 26 ? 4 : age <= 30 ? 3 : age <= 33 ? 2 : 1;
}

export function demandeInitiale(j: Joueur, saison: number): Demande {
  const p = personnalite(j);
  const s = seuilsCap(saison);
  const salaire = Math.max(s.minimum, Math.round((valeurMarche(j, saison) * (0.97 + 0.12 * p.argent)) / 10_000) * 10_000);
  return { salaire, annees: dureeIdeale(j.age) };
}

const effectifStandard = (ligue: Ligue, equipeId: string) =>
  Object.values(ligue.joueurs).filter((j) => j.equipeId === equipeId && j.contrat?.type !== 'twoWay');

/** Ce que l'équipe peut proposer à ce joueur : espace sous le cap, Bird rights, mid-level ou minimum. */
export function budgetPour(ligue: Ligue, equipeId: string, j: Joueur): { max: number; moyen: string } {
  const s = seuilsCap(ligue.saison);
  const masse = masseSalariale(effectifStandard(ligue, equipeId)) + masseCoupes(ligue, equipeId);
  const maxContrat = s.cap * (j.age >= 30 ? 0.35 : j.age >= 26 ? 0.3 : 0.25);
  if (j.droitsBird === equipeId) return { max: maxContrat, moyen: 'Bird rights' };
  const espace = s.cap - masse;
  const fa = ligue.freeAgency;
  const mleDispo = !fa?.mleUtilisee.includes(equipeId);
  const mle = !mleDispo ? 0 : masse < s.apron1 ? s.cap * 0.087 : masse < s.apron2 ? s.cap * 0.034 : 0;
  if (espace >= mle && espace > s.minimum) return { max: Math.min(maxContrat, espace), moyen: 'Espace sous le cap' };
  if (mle > s.minimum) return { max: mle, moyen: masse < s.apron1 ? 'Mid-level exception' : 'Mid-level (équipes à la taxe)' };
  return { max: s.minimum, moyen: 'Salaire minimum' };
}

function forceEquipes(ligue: Ligue): Record<string, number> {
  const l = ligue.equipes.map((e) => ({ id: e.id, r: noteEquipe(effectifStandard(ligue, e.id).map((j) => j.general)) })).sort((a, b) => a.r - b.r);
  // 0 = la plus faible, 1 = la plus forte
  return Object.fromEntries(l.map((x, i) => [x.id, i / (l.length - 1)]));
}

/** Rang que le joueur aurait dans l'effectif de l'équipe (1 = meilleur). */
function rangDans(ligue: Ligue, equipeId: string, j: Joueur): number {
  return effectifStandard(ligue, equipeId).filter((x) => x.general > j.general).length + 1;
}

/**
 * Note qu'un joueur donne à une offre (1 = exactement ce qu'il attend). Même calcul pour toi et pour l'IA.
 */
export function evaluerOffre(ligue: Ligue, j: Joueur, o: Omit<OffreFA, 'jour' | 'joueurId'>, forces = forceEquipes(ligue), demande?: Demande): number {
  const d = demande ?? (freeAgencyEnCours(ligue) ? ligue.freeAgency?.demandes[j.id] : undefined) ?? demandeInitiale(j, ligue.saison);
  const p = personnalite(j);
  const argent = o.salaire / d.salaire;
  let score = 1 + (argent - 1) * (0.8 + 0.6 * p.argent);
  score -= Math.abs(o.annees - d.annees) * 0.025;
  if (o.option === 'joueur') score += 0.04;
  if (o.option === 'equipe') score -= 0.04;
  // Temps de jeu : un bon joueur veut être titulaire ; la promesse doit être crédible.
  const rang = rangDans(ligue, o.equipeId, j);
  const credible = o.role === 'titulaire' ? rang <= 6 : o.role === 'rotation' ? rang <= 10 : true;
  if (j.general >= 74) score += o.role === 'titulaire' ? 0.06 : o.role === 'rotation' ? 0.01 : -0.06;
  else score += o.role === 'banc' ? -0.01 : 0.02;
  if (!credible) score -= 0.04;
  // Ambition : les vétérans et les stars veulent gagner.
  const poidsAmbition = (j.age >= 30 || j.general >= 82 ? 0.14 : 0.05) * (0.5 + p.ambition);
  score += (forces[o.equipeId] - 0.5) * poidsAmbition;
  if (GRANDS_MARCHES.has(o.equipeId)) score += 0.02;
  if (j.droitsBird === o.equipeId) score += 0.06 * p.fidelite;
  // Talent de négociation de ton coach (les GM de l'IA sont neutres).
  score += (attributCoach(ligue, o.equipeId, 'negociation') - 60) * 0.0008;
  return Math.round(score * 1000) / 1000;
}

export function avisJoueur(score: number): { texte: string; couleur: string } {
  if (score >= 1.05) return { texte: 'Très intéressé : il devrait signer si personne ne fait mieux.', couleur: 'vert' };
  if (score >= 0.98) return { texte: 'Intéressé, mais il attend peut-être une meilleure offre.', couleur: 'vert' };
  if (score >= 0.88) return { texte: 'Hésitant : l’offre est un peu juste.', couleur: 'orange' };
  return { texte: 'Pas intéressé par cette offre.', couleur: 'rouge' };
}

/** Ouvre la free agency : demandes de tous les agents libres. */
export function ouvrirFreeAgency(ligue: Ligue): EtatFreeAgency {
  const demandes: Record<string, Demande> = {};
  for (const j of Object.values(ligue.joueurs)) if (j.equipeId === AGENT_LIBRE) demandes[j.id] = demandeInitiale(j, ligue.saison);
  ligue.freeAgency = { saison: ligue.saison, jour: 1, jourMax: 10, offres: [], demandes, mleUtilisee: [], termine: false };
  return ligue.freeAgency;
}

export function freeAgencyEnCours(ligue: Ligue): EtatFreeAgency | null {
  const fa = ligue.freeAgency;
  return fa && fa.saison === ligue.saison && !fa.termine ? fa : null;
}

/** Tu fais (ou remplaces) une offre. Renvoie un message d'erreur si elle n'est pas possible. */
export function faireOffre(ligue: Ligue, o: Omit<OffreFA, 'jour' | 'equipeId'>): string | null {
  const fa = freeAgencyEnCours(ligue);
  if (!fa) return 'La free agency est terminée.';
  const j = ligue.joueurs[o.joueurId];
  if (!j || j.equipeId !== AGENT_LIBRE) return 'Ce joueur n’est plus libre.';
  const equipeId = ligue.equipeJoueur;
  const s = seuilsCap(ligue.saison);
  if (o.salaire < s.minimum) return `Le salaire minimum est de ${(s.minimum / 1e6).toFixed(2).replace('.', ',')} M$.`;
  const b = budgetPour(ligue, equipeId, j);
  if (o.salaire > b.max + 1) return `Trop cher pour ta masse salariale : maximum ${(b.max / 1e6).toFixed(1).replace('.', ',')} M$ (${b.moyen}).`;
  const limite = limiteContrats(ligue, equipeId);
  if (effectifStandard(ligue, equipeId).length >= limite) return `Ton effectif est complet (${limite} contrats).`;
  if (o.annees < 1 || o.annees > 5) return 'Durée possible : 1 à 5 ans.';
  fa.offres = fa.offres.filter((x) => !(x.joueurId === o.joueurId && x.equipeId === equipeId));
  fa.offres.push({ ...o, equipeId, jour: fa.jour });
  return null;
}

/** Signature directe pour 1 an à un salaire donné (invité du training camp). */
export function signerMinimum(ligue: Ligue, joueurId: string, salaire: number): string | null {
  const j = ligue.joueurs[joueurId];
  if (!j || j.equipeId !== AGENT_LIBRE) return 'Ce joueur n’est plus libre.';
  const avantCoupEnvoi = ligue.phase === 'saison' && ligue.preparation?.saison === ligue.saison;
  if (!ligue.freeAgency && !avantCoupEnvoi) return 'Les signatures se font pendant l’été.';
  const limite = limiteContrats(ligue, ligue.equipeJoueur);
  if (effectifStandard(ligue, ligue.equipeJoueur).length >= limite) return `Ton effectif est complet (${limite} contrats).`;
  signer(ligue, j, { joueurId, equipeId: ligue.equipeJoueur, salaire, annees: 1, role: 'banc', jour: ligue.freeAgency?.jour ?? 0 });
  return null;
}

export function retirerOffre(ligue: Ligue, joueurId: string): void {
  const fa = ligue.freeAgency;
  if (fa) fa.offres = fa.offres.filter((x) => !(x.joueurId === joueurId && x.equipeId === ligue.equipeJoueur));
}

function signer(ligue: Ligue, j: Joueur, o: OffreFA): void {
  const fa = ligue.freeAgency;
  const s = seuilsCap(ligue.saison);
  const masse = masseSalariale(effectifStandard(ligue, o.equipeId)) + masseCoupes(ligue, o.equipeId);
  if (j.droitsBird !== o.equipeId && o.salaire > s.cap - masse && o.salaire > s.minimum * 1.01) fa?.mleUtilisee.push(o.equipeId);
  const ancien = j.droitsBird;
  j.equipeId = o.equipeId;
  const c: Contrat = nouveauContrat(j, o.salaire, o.annees, ligue.saison);
  if (o.option) c.option = o.option;
  j.contrat = c;
  j.moral = 70;
  j.frustration = 0;
  delete j.griefs;
  delete j.demandeTransfert;
  delete j.droitsBird;
  delete j.affilie;
  if (fa) {
    fa.offres = fa.offres.filter((x) => x.joueurId !== j.id);
    delete fa.demandes[j.id];
  }
  const e = ligue.equipes.find((x) => x.id === o.equipeId)!;
  ligue.transactions.push({
    saison: ligue.saison,
    type: ancien === o.equipeId ? 'prolongation' : 'signature',
    joueurId: j.id,
    nom: j.nom,
    equipeId: o.equipeId,
    salaire: c.salaire,
    annees: c.annees,
    texte: ancien === o.equipeId ? `${j.nom} re-signe chez les ${e.nom}.` : `${j.nom} signe ${o.annees} an${o.annees > 1 ? 's' : ''} chez les ${e.nom}.`,
  });
}

/** Offre réaliste que fait l'IA (même logique de valeur que pour toi). */
function offresIA(ligue: Ligue, rng: Aleatoire): void {
  const fa = ligue.freeAgency!;
  const libres = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === AGENT_LIBRE)
    .sort((a, b) => b.general - a.general);
  for (const e of [...ligue.equipes].sort(() => rng.suivant() - 0.5)) {
    if (e.id === ligue.equipeJoueur) continue;
    if (fa.offres.some((o) => o.equipeId === e.id)) continue; // une offre à la fois
    const effectif = effectifStandard(ligue, e.id);
    if (effectif.length >= EFFECTIF_MAX_FA) continue;
    if (effectif.length >= 13 && !rng.chance(0.55)) continue;
    const besoin = posteFaible(effectif);
    const cible = libres
      .filter((j) => {
        const d = fa.demandes[j.id];
        return d && d.salaire <= budgetPour(ligue, e.id, j).max * 1.08;
      })
      .map((j) => ({
        j,
        s: j.general + (j.poste === besoin ? 2 : 0) - malusAffilie(ligue, j) + (j.age <= 24 ? (j.potentiel - j.general) * 0.3 : 0) + rng.normale(0, 1.2),
      }))
      .sort((a, b) => b.s - a.s)[0]?.j;
    if (!cible) continue;
    const d = fa.demandes[cible.id];
    const b = budgetPour(ligue, e.id, cible);
    const salaire = Math.round(Math.min(b.max, d.salaire * (0.94 + rng.suivant() * 0.14)) / 10_000) * 10_000;
    const rang = rangDans(ligue, e.id, cible);
    fa.offres.push({
      joueurId: cible.id,
      equipeId: e.id,
      salaire: Math.max(seuilsCap(ligue.saison).minimum, salaire),
      annees: Math.max(1, Math.min(5, d.annees + rng.entier(-1, 1))),
      role: rang <= 5 ? 'titulaire' : rang <= 9 ? 'rotation' : 'banc',
      jour: fa.jour,
    });
  }
}

function posteFaible(effectif: Joueur[]): Joueur['poste'] {
  const postes: Joueur['poste'][] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const score = (p: Joueur['poste']) =>
    effectif
      .filter((j) => j.poste === p)
      .map((j) => j.general)
      .sort((a, b) => b - a)
      .slice(0, 2)
      .reduce((a, b) => a + b, 0);
  return [...postes].sort((a, b) => score(a) - score(b))[0];
}

/** Une journée de free agency : l'IA fait ses offres, puis les joueurs choisissent (ou attendent). */
export function jourFreeAgency(ligue: Ligue): void {
  const fa = freeAgencyEnCours(ligue);
  if (!fa) return;
  const rng = new Aleatoire((hacher(`fa${ligue.saison}-${fa.jour}`) ^ ligue.graine) >>> 0);
  offresIA(ligue, rng);
  const forces = forceEquipes(ligue);
  const seuil = 1 - 0.025 * (fa.jour - 1);
  const s = seuilsCap(ligue.saison);
  const parJoueur = new Map<string, OffreFA[]>();
  for (const o of fa.offres) parJoueur.set(o.joueurId, [...(parJoueur.get(o.joueurId) ?? []), o]);
  // Les meilleurs joueurs choisissent en premier.
  const ordre = [...parJoueur.keys()].sort((a, b) => (ligue.joueurs[b]?.general ?? 0) - (ligue.joueurs[a]?.general ?? 0));
  for (const id of ordre) {
    const j = ligue.joueurs[id];
    if (!j || j.equipeId !== AGENT_LIBRE) continue;
    // On ne garde que les offres encore possibles (effectif, masse salariale).
    const valides = (parJoueur.get(id) ?? []).filter(
      (o) =>
        effectifStandard(ligue, o.equipeId).length < limiteContrats(ligue, o.equipeId) &&
        (o.salaire <= s.minimum * 1.01 || o.salaire <= budgetPour(ligue, o.equipeId, j).max + 1),
    );
    const notees = valides.map((o) => ({ o, score: evaluerOffre(ligue, j, o, forces) })).sort((a, b) => b.score - a.score);
    const meilleure = notees[0];
    if (meilleure && meilleure.score >= seuil) signer(ligue, j, meilleure.o);
  }
  // Les offres de l'IA non retenues expirent après deux jours ; les demandes baissent avec le temps.
  fa.offres = fa.offres.filter((o) => o.equipeId === ligue.equipeJoueur || fa.jour - o.jour < 2);
  for (const [id, d] of Object.entries(fa.demandes)) {
    if (ligue.joueurs[id]?.equipeId !== AGENT_LIBRE) {
      delete fa.demandes[id];
      continue;
    }
    d.salaire = Math.max(s.minimum, Math.round((d.salaire * 0.95) / 10_000) * 10_000);
  }
  fa.jour++;
}

/** Termine la free agency (jours restants simulés). */
export function terminerFreeAgency(ligue: Ligue): void {
  const fa = freeAgencyEnCours(ligue);
  if (!fa) return;
  while (fa.jour <= fa.jourMax) jourFreeAgency(ligue);
  fa.termine = true;
  fa.offres = [];
}

// ---------------------------------------------------------------------------------------------
// Pendant la saison : les agents libres restent sur le marché et on peut les signer à tout moment
// (jusqu'à la fin de la saison régulière), s'il reste une place dans l'effectif.

/** Peut-on signer un agent libre en ce moment ? (null si oui, sinon la raison) */
export function signatureEnSaisonPossible(ligue: Ligue): string | null {
  if (freeAgencyEnCours(ligue)) return null;
  if (ligue.phase === 'saison') return null;
  if (ligue.phase === 'intersaison') return null;
  return 'Les signatures reprennent après la draft, avec la free agency de l’été.';
}

/**
 * Ce que demande un agent libre en cours de saison. Personne ne l'a signé l'été : ses exigences baissent
 * au fil des semaines, jusqu'au minimum pour la plupart.
 */
export function demandeEnSaison(ligue: Ligue, j: Joueur): Demande {
  const d = demandeInitiale(j, ligue.saison);
  const s = seuilsCap(ligue.saison);
  const avancee = Math.min(1, ligue.jour / 150);
  const facteur = 0.8 - 0.3 * avancee;
  return { salaire: Math.max(s.minimum, Math.round((d.salaire * facteur) / 10_000) * 10_000), annees: j.age >= 30 ? 1 : 2 };
}

/** Rôle que le joueur aurait chez toi (selon son rang dans l'effectif). */
export function roleProbable(ligue: Ligue, equipeId: string, j: Joueur): Role {
  const r = rangDans(ligue, equipeId, j);
  return r <= 5 ? 'titulaire' : r <= 9 ? 'rotation' : 'banc';
}

/** Avis du joueur sur une offre en cours de saison (même règle que l'été, avec sa demande du moment). */
export function evaluerOffreEnSaison(ligue: Ligue, j: Joueur, salaire: number, annees: number, equipeId = ligue.equipeJoueur): number {
  return evaluerOffre(ligue, j, { equipeId, salaire, annees, role: roleProbable(ligue, equipeId, j) }, forceEquipes(ligue), demandeEnSaison(ligue, j));
}

/** Tu signes un agent libre en cours de saison. Renvoie un message d'erreur, ou null si c'est signé. */
export function signerEnSaison(ligue: Ligue, joueurId: string, salaire: number, annees: number): string | null {
  const raison = signatureEnSaisonPossible(ligue);
  if (raison) return raison;
  if (freeAgencyEnCours(ligue)) return 'C’est la free agency : fais-lui une offre, il répondra dans les prochains jours.';
  const j = ligue.joueurs[joueurId];
  if (!j || j.equipeId !== AGENT_LIBRE) return 'Ce joueur n’est plus libre.';
  const moi = ligue.equipeJoueur;
  const s = seuilsCap(ligue.saison);
  const limite = limiteContrats(ligue, moi);
  if (effectifStandard(ligue, moi).length >= limite) return `Ton effectif est complet (${limite} contrats) : coupe ou échange un joueur d’abord.`;
  if (salaire < s.minimum) return `Le salaire minimum est de ${(s.minimum / 1e6).toFixed(2).replace('.', ',')} M$.`;
  const b = budgetPour(ligue, moi, j);
  if (salaire > b.max + 1) return `Trop cher pour ta masse salariale : maximum ${(b.max / 1e6).toFixed(1).replace('.', ',')} M$ (${b.moyen}).`;
  if (annees < 1 || annees > 3) return 'En cours de saison : 1 à 3 ans.';
  if (evaluerOffreEnSaison(ligue, j, salaire, annees) < 0.97) return `${j.nom} refuse : l’offre ne lui convient pas.`;
  conclureSignatureEnSaison(ligue, j, moi, salaire, annees);
  return null;
}

function conclureSignatureEnSaison(ligue: Ligue, j: Joueur, equipeId: string, salaire: number, annees: number): void {
  j.equipeId = equipeId;
  j.contrat = nouveauContrat(j, salaire, annees, ligue.saison);
  j.moral = 70;
  j.frustration = 0;
  delete j.affilie;
  delete j.droitsBird;
  delete j.demandeTransfert;
  const e = ligue.equipes.find((x) => x.id === equipeId)!;
  ligue.transactions.push({
    saison: ligue.saison,
    type: 'signature',
    joueurId: j.id,
    nom: j.nom,
    equipeId,
    salaire: j.contrat.salaire,
    annees,
    texte: `${j.nom} signe ${annees} an${annees > 1 ? 's' : ''} chez les ${e.nom} en cours de saison.`,
  });
}

/**
 * Chaque semaine de la saison régulière, quelques équipes de l'IA complètent leur effectif (blessures,
 * places libres) avec le meilleur agent libre disponible, presque toujours au minimum.
 */
export function signaturesIAEnSaison(ligue: Ligue): void {
  if (ligue.phase !== 'saison' || ligue.jour % 7 !== 3) return;
  const rng = new Aleatoire((hacher(`fa-saison${ligue.saison}-${ligue.jour}`) ^ ligue.graine) >>> 0);
  const s = seuilsCap(ligue.saison);
  for (const e of ligue.equipes) {
    if (e.id === ligue.equipeJoueur) continue;
    const effectif = effectifStandard(ligue, e.id);
    if (effectif.length >= EFFECTIF_MAX_FA) continue;
    const blesses = effectif.filter((j) => j.blessure && j.blessure.joursRestants > 14).length;
    const p = effectif.length < 13 ? 0.9 : blesses >= 2 ? 0.35 : 0.06;
    if (!rng.chance(p)) continue;
    const besoin = posteFaible(effectif.filter((j) => !j.blessure));
    const cible = Object.values(ligue.joueurs)
      .filter((j) => j.equipeId === AGENT_LIBRE && demandeEnSaison(ligue, j).salaire <= Math.max(s.minimum, budgetPour(ligue, e.id, j).max))
      .map((j) => ({ j, v: j.general + (j.poste === besoin ? 2 : 0) - malusAffilie(ligue, j) + rng.normale(0, 1.5) }))
      .sort((a, b) => b.v - a.v)[0]?.j;
    if (!cible || cible.general < 55) continue;
    const d = demandeEnSaison(ligue, cible);
    conclureSignatureEnSaison(ligue, cible, e.id, d.salaire, 1);
  }
}
