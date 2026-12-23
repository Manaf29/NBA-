import { LIGUE } from './marque';
// Salles (arénas) : chaque club joue dans sa vraie salle. L'affluence dépend des résultats, des stars,
// du confort de la salle, du prix des billets et du marché ; la billetterie et les sponsors font les revenus.
// Tu peux rénover, construire une nouvelle salle (avec l'accord du proprio et, s'il faut de l'argent public,
// un vote des habitants) ou demander à la NBA de déménager la franchise.

import donnees from '../data/salles.json';
import { publier } from './actualites';
import { notifier } from './notifications';
import { seuilsCap } from './contrats';
import { Aleatoire, hacher } from './rng';
import { effectif, type Ligue } from './saison';
import { directiveStaff, noteStaff } from './staff';
import { maillotsRetires } from './maillots';
import type { PhaseMatch } from './types';

export type PolitiquePrix = 'bas' | 'normal' | 'eleve';

export interface SaisonSalle {
  saison: number;
  matchs: number;
  spectateurs: number;
  recette: number;
  complets: number;
}

export interface EtatSalle {
  nom: string;
  /** titre de l'article Wikipédia (pour la photo) ; absent pour une salle inventée */
  wiki?: string;
  ville: string;
  capacite: number;
  ouverture: number;
  /** confort, loges, écrans : 1 à 5 */
  standing: number;
  /** état général 0-100 (baisse chaque année) */
  etat: number;
  /** taille du marché : 1 (petit) à 4 (géant) */
  marche: number;
  prix: PolitiquePrix;
  /** droits de nom de la salle (M$ par an, versés par le sponsor) */
  naming: number;
  /** marché riche (Las Vegas) : billets et sponsors plus chers à taille égale */
  prestige?: number;
  /** nom de la salle sans sponsor (repris quand le contrat de nom s'arrête) */
  nomPropre?: string;
  /** contrat de droits de nom en cours (ton club) */
  contratNaming?: ContratNaming;
  /** saison où tu as refusé toutes les propositions (nouvelles offres deux saisons plus tard) */
  refusNaming?: number;
  /** la salle porte le nom d'une légende du club (pas de sponsor tant que l'hommage dure) */
  hommage?: { nom: string; depuis: number };
  /** saison en cours (affluence) et bilan de l'équipe pour l'attrait */
  courante: SaisonSalle & { v: number; d: number };
  historique: SaisonSalle[];
  anciennes: { nom: string; de: number; a: number; ville: string }[];
  /** saison du déménagement (lune de miel avec les nouveaux fans) */
  arriveeVille?: number;
}

export interface ContratNaming {
  sponsor: string;
  nom: string;
  /** M$ par an (en dollars 2027, suivent l'inflation) */
  montant: number;
  debut: number;
  /** dernière saison du contrat */
  jusqua: number;
}

export interface OffreNaming {
  sponsor: string;
  nom: string;
  montant: number;
  annees: number;
  /** le sponsor actuel qui propose de prolonger */
  renouvellement?: boolean;
}

export type TypeProjet = 'renovation' | 'renovationLourde' | 'nouvelle' | 'demenagement';
export type StatutProjet = 'vote' | 'demande' | 'chantier' | 'livre' | 'refuse';

export interface ProjetSalle {
  id: string;
  equipeId: string;
  type: TypeProjet;
  statut: StatutProjet;
  nom: string;
  wiki?: string;
  capacite: number;
  cout: number;
  /** part payée par la ville (argent public), 0 à 0,5 */
  partPublique: number;
  lance: number;
  livraison: number;
  /** vote des habitants : jour de la saison où il a lieu */
  vote?: { saison: number; jour: number; pour?: number };
  ville?: string;
  marche?: number;
  emplacement?: 'centre' | 'peripherie';
  naming?: number;
  /** déménagement : nouveau nom de l'équipe (sinon elle garde le sien) */
  nouveauNom?: string;
  /** remboursement annuel à la charge du club */
  annuite: number;
  journal: string[];
}

export interface EtatSalles {
  parEquipe: Record<string, EtatSalle>;
  projets: ProjetSalle[];
}

interface DonneeSalle {
  nom: string;
  wiki?: string;
  capacite: number;
  ouverture: number;
  renovee?: number;
  marche?: number;
  prestige?: number;
  sansSponsor?: boolean;
}

export interface VilleCandidate {
  ville: string;
  etat: string;
  marche: number;
  prestige?: number;
  salle: DonneeSalle;
}

const SALLES = donnees.salles as Record<string, DonneeSalle>;
export const VILLES_CANDIDATES = donnees.villes as VilleCandidate[];

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

export const LIBELLE_PRIX: Record<PolitiquePrix, { nom: string; effet: string }> = {
  bas: { nom: 'Billets pas chers', effet: '−15 % sur le prix, +6 % de remplissage. Les fans apprécient.' },
  normal: { nom: 'Prix du marché', effet: 'Équilibre entre remplissage et recette.' },
  eleve: { nom: 'Billets chers', effet: '+20 % sur le prix, −7 % de remplissage. Risqué si l’équipe perd.' },
};

export const LIBELLE_STANDING = ['', 'Vétuste', 'Correcte', 'Moderne', 'Haut de gamme', 'Dernier cri'];

function standingDepuisAge(annee: number, saison: number, ouverture: number): number {
  const age = saison - annee;
  if (ouverture >= 2019 && age <= 6) return 5;
  return age < 6 ? 5 : age < 12 ? 4 : age < 22 ? 3 : 2;
}

/** Salle d'un club (créée à la première demande d'après les vraies données). */
export function salleDe(ligue: Ligue, equipeId: string): EtatSalle {
  const reg = (ligue.salles ??= { parEquipe: {}, projets: [] });
  let s = reg.parEquipe[equipeId];
  if (!s) {
    const e = ligue.equipes.find((x) => x.id === equipeId);
    const d: DonneeSalle = SALLES[equipeId] ?? { nom: `${e?.ville ?? equipeId} Arena`, capacite: 18000, ouverture: ligue.saison, marche: 1 };
    const derniere = Math.max(d.ouverture, d.renovee ?? 0);
    const saisonRef = ligue.saison - 1;
    s = reg.parEquipe[equipeId] = {
      nom: d.nom,
      wiki: d.wiki,
      ville: e?.ville ?? '',
      capacite: d.capacite,
      ouverture: d.ouverture,
      standing: standingDepuisAge(derniere, saisonRef, d.ouverture),
      etat: Math.round(clamp(100 - (saisonRef - derniere) * 2.2, 45, 100)),
      marche: d.marche ?? 1,
      prix: 'normal',
      naming: SALLES[equipeId] && d.ouverture < ligue.saison && !d.sansSponsor ? NAMING_MARCHE[d.marche ?? 1] : 0,
      prestige: d.prestige,
      courante: { saison: ligue.saison, matchs: 0, spectateurs: 0, recette: 0, complets: 0, v: 0, d: 0 },
      historique: [],
      anciennes: [],
    };
    // Projets réels déjà annoncés (Oklahoma City, Philadelphie).
    for (const p of donnees.projetsReels) {
      if (p.equipeId !== equipeId || reg.projets.some((x) => x.equipeId === equipeId)) continue;
      reg.projets.push({
        id: `reel-${equipeId}`,
        equipeId,
        type: 'nouvelle',
        statut: 'chantier',
        nom: p.nom,
        capacite: p.capacite,
        cout: 0,
        partPublique: 0.5,
        lance: ligue.saison,
        livraison: p.livraison,
        annuite: 0,
        journal: [p.texte],
      });
    }
    // Ton club : le contrat de nom réel court encore quelques saisons (sauf salle sans sponsor).
    if (equipeId === ligue.equipeJoueur && s.naming > 0) creerContratReel(ligue, s, equipeId);
  }
  // Las Vegas, marché riche : les anciennes parties passent au statut de grand marché de luxe.
  if (s.prestige === undefined && s.ville === 'Las Vegas') {
    s.marche = 3;
    s.prestige = 1.25;
  }
  return s;
}

const NAMING_MARCHE = [0, 5, 8, 14, 22];

function sponsorDuNom(nom: string): string {
  return nom.replace(/ (Arena|Center|Centre|Forum|FieldHouse|Fieldhouse|Garden)$/, '').trim() || nom;
}

function creerContratReel(ligue: Ligue, s: EtatSalle, equipeId: string): void {
  if (s.contratNaming || s.naming <= 0) return;
  s.nomPropre ??= `${s.ville} Arena`;
  s.contratNaming = {
    sponsor: sponsorDuNom(s.nom),
    nom: s.nom,
    montant: s.naming,
    debut: ligue.saison - 3,
    jusqua: ligue.saison + (hacher('naming' + equipeId) % 5) + 1,
  };
}

/** Facteur d'inflation (les prix suivent le cap). */
function echelle(ligue: Ligue): number {
  return seuilsCap(ligue.saison).cap / seuilsCap(2027).cap;
}

/** Pourcentage de victoires qui fait venir le public : saison en cours, mêlée à la saison passée en début d'année. */
function pctAttrait(ligue: Ligue, equipeId: string, s: EtatSalle): number {
  const prec = ligue.bilansSaisons?.[ligue.bilansSaisons.length - 1]?.bilans[equipeId];
  const pctPrec = prec && prec.v + prec.d ? prec.v / (prec.v + prec.d) : 0.5;
  const c = s.courante.saison === ligue.saison ? s.courante : { v: 0, d: 0 };
  return (c.v + pctPrec * 12) / (c.v + c.d + 12);
}

/** Ce qui attire le public, hors hasard : résultats, stars, salle, prix, marché, nouveauté. */
export function attrait(ligue: Ligue, equipeId: string, phase: PhaseMatch = 'saison'): number {
  const s = salleDe(ligue, equipeId);
  const pct = pctAttrait(ligue, equipeId, s);
  const stars = Math.min(0.08, effectif(ligue, equipeId).filter((j) => j.general >= 85).length * 0.03);
  let a = 0.86 + s.marche * 0.025 + (pct - 0.5) * 0.55 + stars + (s.standing - 3) * 0.025 + (s.etat - 70) / 800;
  a += s.prix === 'bas' ? 0.06 : s.prix === 'eleve' ? -0.07 : 0;
  if (ligue.saison - s.ouverture <= 1) a += 0.06; // salle neuve
  if (s.arriveeVille !== undefined && ligue.saison - s.arriveeVille <= 1) a += 0.08; // nouveaux fans
  const e = ligue.equipes.find((x) => x.id === equipeId);
  if (e?.expansion && ligue.expansion?.active && ligue.saison <= (ligue.expansion.options.annee ?? 0)) a += 0.06;
  const dir = directiveStaff(ligue, equipeId, 'marketing');
  if (dir === 'billetterie') a += 0.03;
  else if (dir === 'sponsors') a -= 0.01;
  if (equipeId === ligue.equipeJoueur) a += (noteStaff(ligue, equipeId, 'marketing') - 60) / 1000;
  if (phase === 'playoffs') a += 0.25;
  else if (phase === 'playin') a += 0.12;
  return a;
}

/** Prix moyen payé par spectateur (billet, loges, buvette) en dollars. */
export function prixMoyen(ligue: Ligue, s: EtatSalle, phase: PhaseMatch = 'saison'): number {
  const base = ([0, 78, 95, 125, 175][s.marche] ?? 90) * (s.prestige ?? 1);
  const politique = s.prix === 'bas' ? 0.85 : s.prix === 'eleve' ? 1.2 : 1;
  const tour = phase === 'playoffs' ? 1.7 : phase === 'playin' ? 1.3 : 1;
  return base * (0.85 + s.standing * 0.05) * politique * tour * 1.45 * echelle(ligue);
}

/** Affluence d'un match à domicile, inscrite dans le bilan de la salle. */
export function enregistrerAffluence(ligue: Ligue, matchId: string, domicile: string, exterieur: string, phase: PhaseMatch, gagnantDom: boolean): number {
  const s = salleDe(ligue, domicile);
  if (s.courante.saison !== ligue.saison) s.courante = { saison: ligue.saison, matchs: 0, spectateurs: 0, recette: 0, complets: 0, v: 0, d: 0 };
  const rng = new Aleatoire((hacher('affluence' + matchId) ^ ligue.graine) >>> 0);
  // Les grosses affiches (stars adverses) remplissent un peu plus.
  const affiche = Math.min(0.04, effectif(ligue, exterieur).filter((j) => j.general >= 87).length * 0.02);
  // Soir de cérémonie (maillot retiré) : tout le monde veut y être.
  const ceremonie = ligue.maillots?.retires.some((m) => m.equipeId === domicile && m.saison === ligue.saison && m.ceremonie?.jour === ligue.jour) ? 0.2 : 0;
  const a = attrait(ligue, domicile, phase) + affiche + ceremonie + rng.normale(0, 0.035);
  const taux = clamp(a, 0.5, 1);
  const spectateurs = Math.round(s.capacite * taux);
  const c = s.courante;
  c.matchs++;
  c.spectateurs += spectateurs;
  c.recette += spectateurs * prixMoyen(ligue, s, phase);
  if (a >= 1) c.complets++;
  if (phase === 'saison') {
    const ext = salleDe(ligue, exterieur);
    if (ext.courante.saison !== ligue.saison) ext.courante = { saison: ligue.saison, matchs: 0, spectateurs: 0, recette: 0, complets: 0, v: 0, d: 0 };
    if (gagnantDom) {
      c.v++;
      ext.courante.d++;
    } else {
      c.d++;
      ext.courante.v++;
    }
  }
  return spectateurs;
}

/** Billetterie de la saison : déjà encaissée + estimation des matchs à domicile restants. */
export function billetterieSaison(ligue: Ligue, equipeId: string): { encaisse: number; prevue: number; remplissage: number } {
  const s = salleDe(ligue, equipeId);
  const c = s.courante.saison === ligue.saison ? s.courante : { matchs: 0, spectateurs: 0, recette: 0 };
  const restants =
    ligue.phase === 'terminee' || ligue.phase === 'intersaison'
      ? 0
      : ligue.calendrier.filter((m) => m.phase === 'saison' && m.domicile === equipeId && !ligue.resultats[m.id]).length;
  const parMatch = c.matchs ? c.recette / c.matchs : s.capacite * clamp(attrait(ligue, equipeId), 0.5, 1) * prixMoyen(ligue, s);
  const sansMatch = ligue.phase === 'intersaison' && c.matchs === 0 ? 41 : 0;
  return {
    encaisse: c.recette,
    prevue: c.recette + parMatch * (restants + sansMatch),
    remplissage: c.matchs ? c.spectateurs / c.matchs / s.capacite : clamp(attrait(ligue, equipeId), 0.5, 1),
  };
}

/** Sponsors (maillot, partenaires, droits de nom de la salle) : marché, résultats, marketing, popularité. */
export function sponsorsSaison(ligue: Ligue, equipeId: string): number {
  const s = salleDe(ligue, equipeId);
  const pct = pctAttrait(ligue, equipeId, s);
  const marketing = noteStaff(ligue, equipeId, 'marketing');
  const dir = directiveStaff(ligue, equipeId, 'marketing');
  const popularite = equipeId === ligue.equipeJoueur ? (ligue.coach?.popularite ?? 50) : 50;
  let x = (18 + s.marche * 7) * (s.prestige ?? 1) * 1e6 * (1 + (marketing - 60) / 200) * (0.8 + pct * 0.4) * (1 + (popularite - 50) / 400);
  x *= dir === 'sponsors' ? 1.1 : dir === 'image' ? 1.03 : dir === 'billetterie' ? 0.97 : 1;
  return (x + s.naming * 1e6) * echelle(ligue);
}

/** Droits TV (nationaux, partagés) et locaux selon le marché. */
export function droitsTV(ligue: Ligue, equipeId: string): number {
  const s = salleDe(ligue, equipeId);
  return (105 + [0, 12, 22, 35, 50][s.marche]) * 1e6 * echelle(ligue);
}

/** Boutique et maillots : les stars font vendre. */
export function boutique(ligue: Ligue, equipeId: string): number {
  const stars = effectif(ligue, equipeId).filter((j) => j.general >= 85).length;
  return (8 + stars * 4 + salleDe(ligue, equipeId).marche * 2) * 1e6 * echelle(ligue);
}

/** Frais de la salle : entretien (plus cher pour une vieille salle) et remboursement des projets. */
export function fraisSalle(ligue: Ligue, equipeId: string): { entretien: number; remboursement: number } {
  const s = salleDe(ligue, equipeId);
  const entretien = (3 + (100 - s.etat) / 20) * 1e6 * echelle(ligue);
  const remboursement = (ligue.salles?.projets ?? [])
    .filter((p) => p.equipeId === equipeId && (p.statut === 'chantier' || p.statut === 'livre') && ligue.saison < p.lance + 30)
    .reduce((t, p) => t + p.annuite, 0);
  return { entretien, remboursement };
}

export function changerPrix(ligue: Ligue, prix: PolitiquePrix): void {
  salleDe(ligue, ligue.equipeJoueur).prix = prix;
}

// ————————————————————————————————————————— Projets —————————————————————————————————————————

export function projetEnCours(ligue: Ligue, equipeId = ligue.equipeJoueur): ProjetSalle | undefined {
  return ligue.salles?.projets.find((p) => p.equipeId === equipeId && (p.statut === 'vote' || p.statut === 'demande' || p.statut === 'chantier'));
}

export function coutRenovation(ligue: Ligue, lourde: boolean): number {
  const s = salleDe(ligue, ligue.equipeJoueur);
  return Math.round(((lourde ? 220 : 45) + (s.capacite / 1000) * (lourde ? 6 : 1)) * 1e6 * echelle(ligue));
}

export function coutNouvelleSalle(ligue: Ligue, capacite: number, emplacement: 'centre' | 'peripherie'): number {
  return Math.round((1500 + (capacite - 17000) * 0.12 + (emplacement === 'centre' ? 350 : 0)) * 1e6 * echelle(ligue));
}

/**
 * Le proprio paie : il accepte selon son caractère, sa confiance en toi, l'état de la salle,
 * ton directeur financier et la part prise par la ville.
 */
export function avisProprio(ligue: Ligue, cout: number, partPublique = 0): { accord: boolean; message: string; score: number } {
  const p = ligue.proprio;
  const s = salleDe(ligue, ligue.equipeJoueur);
  if (ligue.rachats?.propriete?.equipeId === ligue.equipeJoueur) return { accord: true, message: 'C’est ton club : tu décides seul.', score: 100 };
  if (!p) return { accord: false, message: 'Pas de proprio pour valider.', score: 0 };
  const charge = (cout * (1 - partPublique)) / 1e6 / echelle(ligue);
  let score = p.confiance * 0.6 + (100 - s.etat) * 0.5 + (5 - s.standing) * 6 - charge / 30;
  score += { gagnant: 5, patient: 5, econome: -15, flambeur: 15 }[p.personnalite];
  score += (noteStaff(ligue, ligue.equipeJoueur, 'financier') - 60) / 3;
  const dir = directiveStaff(ligue, ligue.equipeJoueur, 'financier');
  if (dir === 'investir') score += 8;
  if (dir === 'prudence') score -= 5;
  score = Math.round(score);
  const accord = score >= 35;
  const message = accord
    ? `${p.nom} donne son feu vert : « ${charge > 500 ? 'C’est un énorme investissement, je compte sur toi.' : 'Allons-y, le club en a besoin.'} »`
    : `${p.nom} refuse : « ${p.personnalite === 'econome' ? 'Trop cher pour moi.' : s.etat > 75 ? 'La salle est encore en bon état.' : 'Pas maintenant, gagne d’abord ma confiance.'} »`;
  return { accord, message, score };
}

function nouveauProjet(ligue: Ligue, p: Omit<ProjetSalle, 'id' | 'equipeId' | 'lance' | 'journal'> & { journal?: string[] }): ProjetSalle {
  const reg = (ligue.salles ??= { parEquipe: {}, projets: [] });
  const projet: ProjetSalle = {
    ...p,
    id: `projet-${ligue.saison}-${reg.projets.length}`,
    equipeId: ligue.equipeJoueur,
    lance: ligue.saison,
    journal: p.journal ?? [],
  };
  reg.projets.push(projet);
  return projet;
}

/** Saison où les travaux de l'été en cours ou du prochain sont livrés. */
function prochainEte(ligue: Ligue): number {
  return ligue.phase === 'intersaison' ? ligue.saison : ligue.saison + 1;
}

export function lancerRenovation(ligue: Ligue, lourde: boolean): { ok: boolean; message: string } {
  if (projetEnCours(ligue)) return { ok: false, message: 'Un projet est déjà en cours.' };
  const cout = coutRenovation(ligue, lourde);
  const avis = avisProprio(ligue, cout);
  if (!avis.accord) return { ok: false, message: avis.message };
  const s = salleDe(ligue, ligue.equipeJoueur);
  const livraison = prochainEte(ligue);
  nouveauProjet(ligue, {
    type: lourde ? 'renovationLourde' : 'renovation',
    statut: 'chantier',
    nom: s.nom,
    capacite: s.capacite,
    cout,
    partPublique: 0,
    livraison,
    annuite: Math.round((cout * 0.5) / 30),
    journal: [avis.message],
  });
  if (ligue.phase === 'intersaison') livrerProjets(ligue);
  publier(ligue, {
    type: 'transaction',
    titre: `${s.nom} : ${lourde ? 'grands travaux annoncés' : 'coup de neuf cet été'}`,
    texte: `Le club investit ${(cout / 1e6).toFixed(0)} M$ pour ${lourde ? 'moderniser en profondeur sa salle (loges, écrans, sièges)' : 'rafraîchir sa salle'}.`,
    equipes: [ligue.equipeJoueur],
    joueurs: [],
    importance: 2,
  });
  return { ok: true, message: avis.message };
}

/** Nouvelle salle : accord du proprio, puis vote des habitants si la ville met de l'argent. 3 saisons de chantier. */
export function lancerNouvelleSalle(
  ligue: Ligue,
  o: { nom: string; capacite: number; emplacement: 'centre' | 'peripherie'; partPublique: number; naming: number },
): { ok: boolean; message: string } {
  if (projetEnCours(ligue)) return { ok: false, message: 'Un projet est déjà en cours.' };
  const nom = o.nom.trim();
  if (nom.length < 3) return { ok: false, message: 'Donne un nom à ta salle.' };
  const cout = coutNouvelleSalle(ligue, o.capacite, o.emplacement);
  const avis = avisProprio(ligue, cout, o.partPublique);
  if (!avis.accord) return { ok: false, message: avis.message };
  const vote = o.partPublique > 0;
  const jourVote = ligue.phase === 'saison' ? ligue.jour + 30 : 25;
  const saisonVote = ligue.phase === 'saison' ? ligue.saison : prochainEte(ligue);
  nouveauProjet(ligue, {
    type: 'nouvelle',
    statut: vote ? 'vote' : 'chantier',
    nom,
    capacite: o.capacite,
    cout,
    partPublique: o.partPublique,
    emplacement: o.emplacement,
    naming: o.naming,
    livraison: prochainEte(ligue) + 2,
    vote: vote ? { saison: saisonVote, jour: jourVote } : undefined,
    annuite: Math.round((cout * (1 - o.partPublique) * 0.5) / 30),
    journal: [avis.message],
  });
  const e = ligue.equipes.find((x) => x.id === ligue.equipeJoueur)!;
  publier(ligue, {
    type: 'article',
    titre: `${e.ville} : les ${e.nom} veulent une nouvelle salle`,
    texte: vote
      ? `Projet de ${(cout / 1e9).toFixed(2).replace('.', ',')} Md$ (${nom}, ${o.capacite.toLocaleString('fr-FR')} places). La ville en paierait ${Math.round(o.partPublique * 100)} % : les habitants voteront.`
      : `Projet de ${(cout / 1e9).toFixed(2).replace('.', ',')} Md$ (${nom}, ${o.capacite.toLocaleString('fr-FR')} places), entièrement financé par le privé.`,
    equipes: [ligue.equipeJoueur],
    joueurs: [],
    importance: 3,
  });
  return { ok: true, message: avis.message + (vote ? ' Les habitants voteront dans quelques semaines.' : ' Le chantier peut commencer.') };
}

/** Soutien des habitants (0-1) au projet : popularité du club, résultats, argent public demandé, campagne du marketing. */
export function soutienPopulaire(ligue: Ligue, p: Pick<ProjetSalle, 'partPublique' | 'emplacement'>): number {
  const s = salleDe(ligue, ligue.equipeJoueur);
  const pct = pctAttrait(ligue, ligue.equipeJoueur, s);
  let x = 0.5 + (pct - 0.5) * 0.5 + ((ligue.coach?.popularite ?? 50) - 50) / 250 - p.partPublique * 0.45;
  x += (100 - s.etat) / 400 + (noteStaff(ligue, ligue.equipeJoueur, 'marketing') - 60) / 300;
  if (p.emplacement === 'centre') x += 0.03;
  return clamp(x, 0.15, 0.85);
}

function resoudreVote(ligue: Ligue, p: ProjetSalle): void {
  const rng = new Aleatoire((hacher('vote' + p.id) ^ ligue.graine) >>> 0);
  const pour = clamp(soutienPopulaire(ligue, p) + rng.normale(0, 0.06), 0.1, 0.9);
  p.vote = { ...p.vote!, pour };
  const e = ligue.equipes.find((x) => x.id === p.equipeId)!;
  const pc = `${Math.round(pour * 100)} %`;
  if (pour >= 0.5) {
    p.statut = 'chantier';
    p.journal.push(`Les habitants ont dit oui (${pc}). Le chantier commence.`);
    publier(ligue, {
      type: 'article',
      titre: `${e.ville} dit oui à la nouvelle salle des ${e.nom} (${pc})`,
      texte: `Le projet ${p.nom} est validé par les habitants. Livraison prévue pour la saison ${p.livraison - 1}-${String(p.livraison).slice(2)}.`,
      equipes: [p.equipeId],
      joueurs: [],
      importance: 3,
    });
  } else {
    p.statut = 'refuse';
    p.journal.push(`Les habitants ont dit non (${pc} de oui).`);
    publier(ligue, {
      type: 'article',
      titre: `${e.ville} rejette la nouvelle salle des ${e.nom}`,
      texte: `Seulement ${pc} de oui. Le club peut revoir son projet (moins d’argent public) ou envisager d’autres options.`,
      equipes: [p.equipeId],
      joueurs: [],
      importance: 3,
    });
  }
}

/** Demande de déménagement : le proprio d'abord, puis le vote des propriétaires de la NBA à la fin de la saison. */
export function demanderDemenagement(ligue: Ligue, ville: string, garderNom: boolean, nouveauNom?: string): { ok: boolean; message: string } {
  if (projetEnCours(ligue)) return { ok: false, message: 'Un projet est déjà en cours.' };
  const v = VILLES_CANDIDATES.find((x) => x.ville === ville);
  if (!v) return { ok: false, message: 'Ville inconnue.' };
  if (ligue.equipes.some((e) => e.ville === ville)) return { ok: false, message: `${ville} a déjà une équipe ${LIGUE}.` };
  const s = salleDe(ligue, ligue.equipeJoueur);
  const p = ligue.proprio;
  const proprietaire = ligue.rachats?.propriete?.equipeId === ligue.equipeJoueur;
  if (!proprietaire && p) {
    const taux = s.courante.matchs ? s.courante.spectateurs / s.courante.matchs / s.capacite : 0.9;
    let score = p.confiance * 0.4 + (v.marche - s.marche) * 15 + (taux < 0.85 ? 20 : 0) + (s.etat < 55 ? 15 : 0);
    score += p.personnalite === 'flambeur' ? 10 : p.personnalite === 'patient' ? -10 : 0;
    if (score < 35) return { ok: false, message: `${p.nom} refuse : « Ce club appartient à ${s.ville}. Je ne partirai pas. »` };
  }
  nouveauProjet(ligue, {
    type: 'demenagement',
    statut: 'demande',
    nom: v.salle.nom,
    wiki: v.salle.wiki,
    capacite: v.salle.capacite,
    cout: Math.round(450e6 * echelle(ligue)),
    partPublique: 0,
    livraison: prochainEte(ligue),
    ville: v.ville,
    marche: v.marche,
    annuite: 0,
    nouveauNom: !garderNom && nouveauNom?.trim() ? nouveauNom.trim() : undefined,
    journal: [
      `Demande envoyée à la ${LIGUE}. Les propriétaires voteront à la fin de la saison${!garderNom && nouveauNom?.trim() ? ` ; nouveau nom : ${nouveauNom.trim()}` : ''}.`,
    ],
  });
  const e = ligue.equipes.find((x) => x.id === ligue.equipeJoueur)!;
  publier(ligue, {
    type: 'article',
    titre: `Coup de tonnerre : les ${e.nom} demandent à partir pour ${ville}`,
    texte: `Le club a déposé une demande officielle auprès de la ${LIGUE}. Les fans de ${e.ville} sont sous le choc. Les propriétaires des autres franchises voteront à la fin de la saison.`,
    equipes: [e.id],
    joueurs: [],
    importance: 3,
  });
  // Les fans n'apprécient pas.
  if (ligue.coach) ligue.coach.popularite = Math.max(0, ligue.coach.popularite - 8);
  return { ok: true, message: `Demande envoyée à la ${LIGUE} : vote des propriétaires à la fin de la saison.` };
}

export function annulerProjet(ligue: Ligue): void {
  const p = projetEnCours(ligue);
  if (!p || p.statut === 'chantier') return;
  p.statut = 'refuse';
  p.journal.push('Projet retiré par le club.');
}

/** Chance que les propriétaires de la NBA acceptent le déménagement (il faut les 3/4 des voix). */
export function chanceDemenagement(ligue: Ligue, p: ProjetSalle): number {
  const s = salleDe(ligue, p.equipeId);
  const taux = s.courante.matchs ? s.courante.spectateurs / s.courante.matchs / s.capacite : 0.9;
  let x = 0.3 + (taux < 0.85 ? 0.2 : taux < 0.92 ? 0.08 : -0.1) + (s.etat < 50 ? 0.15 : 0) + ((p.marche ?? 1) - s.marche) * 0.1;
  if (s.marche >= 3) x -= 0.3; // la NBA ne lâche pas un grand marché
  if (ligue.salles?.projets.some((q) => q.equipeId === p.equipeId && q.type === 'nouvelle' && q.statut === 'refuse')) x += 0.15;
  return clamp(x, 0.05, 0.9);
}

function resoudreDemenagement(ligue: Ligue, p: ProjetSalle): void {
  const rng = new Aleatoire((hacher('demenagement' + p.id) ^ ligue.graine) >>> 0);
  const e = ligue.equipes.find((x) => x.id === p.equipeId)!;
  const chance = chanceDemenagement(ligue, p);
  const pour = Math.round(clamp(chance + rng.normale(0, 0.15), 0, 1) * (ligue.equipes.length - 1));
  const requis = Math.ceil((ligue.equipes.length - 1) * 0.75);
  if (pour < requis) {
    p.statut = 'refuse';
    p.journal.push(`Vote des propriétaires : ${pour} pour, ${ligue.equipes.length - 1 - pour} contre (${requis} voix nécessaires). Refusé.`);
    publier(ligue, {
      type: 'article',
      titre: `La ${LIGUE} refuse le départ des ${e.nom} pour ${p.ville}`,
      texte: `${pour} propriétaires pour, il en fallait ${requis}. Le club reste à ${e.ville}.`,
      equipes: [e.id],
      joueurs: [],
      importance: 3,
    });
    return;
  }
  const ancienneVille = e.ville;
  const nouveauNom = p.nouveauNom;
  const s = salleDe(ligue, e.id);
  s.anciennes.push({ nom: s.nom, de: s.ouverture, a: ligue.saison - 1, ville: s.ville });
  const v = VILLES_CANDIDATES.find((x) => x.ville === p.ville)!;
  e.ville = v.ville;
  if (nouveauNom) e.nom = nouveauNom;
  Object.assign(s, {
    nom: v.salle.nom,
    wiki: v.salle.wiki,
    ville: v.ville,
    capacite: v.salle.capacite,
    ouverture: v.salle.ouverture,
    standing: standingDepuisAge(v.salle.ouverture, ligue.saison, v.salle.ouverture),
    etat: Math.round(clamp(100 - (ligue.saison - v.salle.ouverture) * 1.5, 55, 100)),
    marche: v.marche,
    prestige: v.prestige,
    naming: 0,
    nomPropre: v.salle.nom,
    contratNaming: undefined,
    arriveeVille: ligue.saison,
  });
  p.statut = 'livre';
  p.journal.push(`Vote des propriétaires : ${pour} pour. Accepté : bienvenue à ${v.ville} !`);
  publier(ligue, {
    type: 'article',
    titre: `Historique : les ${ancienneVille} ${nouveauNom ? `deviennent les ${e.ville} ${e.nom}` : `${e.nom} déménagent à ${e.ville}`}`,
    texte: `La ${LIGUE} approuve le déménagement (${pour} voix pour). Le club jouera au ${s.nom} (${s.capacite.toLocaleString('fr-FR')} places).`,
    equipes: [e.id],
    joueurs: [],
    importance: 3,
  });
}

function livrer(ligue: Ligue, p: ProjetSalle): void {
  const s = salleDe(ligue, p.equipeId);
  const e = ligue.equipes.find((x) => x.id === p.equipeId);
  if (p.type === 'renovation') {
    s.etat = Math.min(100, s.etat + 40);
    p.journal.push('Travaux terminés : la salle a retrouvé des couleurs.');
  } else if (p.type === 'renovationLourde') {
    s.etat = 100;
    s.standing = Math.min(5, s.standing + 1);
    p.journal.push('Grands travaux terminés : salle modernisée.');
  } else if (p.type === 'nouvelle') {
    s.anciennes.push({ nom: s.nom, de: s.ouverture, a: ligue.saison - 1, ville: s.ville });
    Object.assign(s, { nom: p.nom, wiki: undefined, capacite: p.capacite, ouverture: ligue.saison, standing: 5, etat: 100, naming: p.naming ?? 0 });
    if (p.naming) {
      s.nomPropre = `${s.ville} Arena`;
      s.contratNaming = { sponsor: sponsorDuNom(p.nom), nom: p.nom, montant: p.naming, debut: ligue.saison, jusqua: ligue.saison + 9 };
    } else {
      s.nomPropre = p.nom;
      s.contratNaming = undefined;
    }
    p.journal.push('Inauguration de la nouvelle salle !');
    publier(ligue, {
      type: 'article',
      titre: `Inauguration : ${p.nom} ouvre ses portes`,
      texte: `${e ? `Les ${e.nom}` : 'Le club'} jouent désormais dans une salle neuve de ${p.capacite.toLocaleString('fr-FR')} places.`,
      equipes: [p.equipeId],
      joueurs: [],
      importance: 3,
    });
  }
  p.statut = 'livre';
}

function livrerProjets(ligue: Ligue): void {
  for (const p of ligue.salles?.projets ?? []) if (p.statut === 'chantier' && p.livraison <= ligue.saison) livrer(ligue, p);
}

/** Chaque jour : les votes des habitants prévus ce jour-là. */
export function journeeSalles(ligue: Ligue): void {
  for (const p of ligue.salles?.projets ?? []) {
    if (p.statut === 'vote' && p.vote && (ligue.saison > p.vote.saison || (ligue.saison === p.vote.saison && ligue.jour >= p.vote.jour)))
      resoudreVote(ligue, p);
  }
}

/** Début de saison : la salle repart à zéro pour l'affluence (l'ancienne saison va dans l'historique). */
export function debutSaisonSalles(ligue: Ligue): void {
  for (const e of ligue.equipes) {
    const s = salleDe(ligue, e.id);
    const c = s.courante;
    if (c.saison !== ligue.saison && c.matchs > 0) {
      const { v: _v, d: _d, ...sauve } = c;
      s.historique = [...s.historique, sauve].slice(-20);
    }
    if (c.saison !== ligue.saison) s.courante = { saison: ligue.saison, matchs: 0, spectateurs: 0, recette: 0, complets: 0, v: 0, d: 0 };
  }
  creerContratReel(ligue, salleDe(ligue, ligue.equipeJoueur), ligue.equipeJoueur);
  finContratNaming(ligue);
  const offres = offresNaming(ligue);
  if (offres.length) {
    notifier(ligue, {
      cat: 'marketing',
      titre: `Droits de nom de la salle : ${offres.length} propositions sur ton bureau`,
      texte: `Ton directeur marketing a reçu des offres de sponsors (jusqu’à ${Math.max(...offres.map((o) => o.montant))} M$ par an). Choisis l’une d’elles, ou garde le nom actuel.`,
      page: 'salle',
      ancre: 'droits-nom',
    });
  }
  // Un vote prévu à l'intersaison se tient en début de saison.
  for (const p of ligue.salles?.projets ?? []) if (p.statut === 'vote' && p.vote && p.vote.saison < ligue.saison) p.vote = { saison: ligue.saison, jour: 20 };
}

/**
 * Intersaison (la nouvelle saison vient de commencer dans le calendrier) : les salles vieillissent,
 * les chantiers sont livrés, la NBA vote les déménagements, les clubs de l'IA entretiennent leur salle.
 */
export function intersaisonSalles(ligue: Ligue): void {
  const rng = new Aleatoire((hacher('salles' + ligue.saison) ^ ligue.graine) >>> 0);
  for (const p of ligue.salles?.projets ?? []) {
    if (p.statut === 'demande') resoudreDemenagement(ligue, p);
    else if (p.statut === 'vote') resoudreVote(ligue, p);
  }
  for (const e of ligue.equipes) {
    const s = salleDe(ligue, e.id);
    s.etat = Math.max(20, Math.round(s.etat - rng.entre(1.5, 3)));
    if (ligue.saison - s.ouverture > 15 && s.standing > 2 && rng.chance(0.08)) s.standing--;
    if (e.id === ligue.equipeJoueur) continue;
    // L'IA : petits travaux quand la salle s'abîme, nouvelle salle quand elle est trop vieille.
    if (s.etat < 50 && rng.chance(0.5)) {
      s.etat = Math.min(100, s.etat + 35);
      if (rng.chance(0.4)) s.standing = Math.min(5, s.standing + 1);
    }
    const enProjet = ligue.salles!.projets.some((p) => p.equipeId === e.id && p.statut === 'chantier');
    if (!enProjet && ligue.saison - s.ouverture > 28 && s.etat < 60 && rng.chance(0.12)) {
      const nom = `${['Nouvelle', 'Future'][rng.entier(0, 1)]} salle de ${e.ville}`;
      ligue.salles!.projets.push({
        id: `ia-${e.id}-${ligue.saison}`,
        equipeId: e.id,
        type: 'nouvelle',
        statut: 'chantier',
        nom,
        capacite: rng.entier(17500, 19500),
        cout: 0,
        partPublique: 0.3,
        lance: ligue.saison,
        livraison: ligue.saison + 3,
        annuite: 0,
        journal: ['Projet annoncé par le club.'],
      });
      publier(ligue, {
        type: 'transaction',
        titre: `${e.ville} ${e.nom} : une nouvelle salle pour ${ligue.saison + 2}-${String(ligue.saison + 3).slice(2)}`,
        texte: `L’actuelle ${s.nom} a fait son temps.`,
        equipes: [e.id],
        joueurs: [],
        importance: 1,
      });
    }
  }
  livrerProjets(ligue);
  namingIA(ligue, rng);
}

/** Titre Wikipédia et photo : la photo est cherchée par le navigateur (rien n'est stocké dans la sauvegarde). */
export function titreWiki(s: Pick<EtatSalle, 'wiki'>): string | undefined {
  return s.wiki;
}

// ————————————————————————————————————————— Droits de nom —————————————————————————————————————————

const SPONSORS_NAMING = [
  'Nova Bank',
  'Apex Mobile',
  'Summit Energy',
  'Pulse Airlines',
  'Orbit Tech',
  'Atlas Assurances',
  'Horizon Motors',
  'Crest Health',
  'Neon Pay',
  'Desert Star Resorts',
  'Silverline Casinos',
  'Vertex Cloud',
  'Granite Financial',
  'Bluewave Telecom',
  'Royal Palm Hotels',
  'Zenith Auto',
];

/** Le contrat de nom de ton club arrive à terme : la salle reprend son nom. */
function finContratNaming(ligue: Ligue): void {
  const s = salleDe(ligue, ligue.equipeJoueur);
  const c = s.contratNaming;
  if (!c || ligue.saison <= c.jusqua) return;
  s.anciennes.push({ nom: c.nom, de: c.debut, a: c.jusqua, ville: s.ville });
  s.nom = s.nomPropre ?? `${s.ville} Arena`;
  s.naming = 0;
  s.contratNaming = undefined;
}

/**
 * Propositions de sponsors pour le nom de ta salle : quand il n'y a pas de contrat, ou pendant sa dernière saison
 * (le sponsor actuel propose alors de prolonger). Le montant dépend du marché, des résultats, de ton directeur marketing.
 */
export function offresNaming(ligue: Ligue): OffreNaming[] {
  const id = ligue.equipeJoueur;
  const s = salleDe(ligue, id);
  const c = s.contratNaming;
  if (s.hommage) return [];
  if (s.refusNaming !== undefined && ligue.saison < s.refusNaming + 2) return [];
  if (c && ligue.saison < c.jusqua) return [];
  if (!c && s.naming > 0) return []; // contrat réel pas encore enregistré (salle d'un club que tu viens de prendre)
  const rng = new Aleatoire((hacher(`offres-naming${id}${ligue.saison}`) ^ ligue.graine) >>> 0);
  const marketing = noteStaff(ligue, id, 'marketing');
  const pct = pctAttrait(ligue, id, s);
  const base = NAMING_MARCHE[s.marche] * (s.prestige ?? 1) * (1 + (marketing - 60) / 150) * (0.85 + pct * 0.3) * (0.9 + s.standing * 0.04);
  const propre = s.nomPropre ?? s.nom;
  const noms = [...SPONSORS_NAMING];
  rng.melanger(noms);
  const offres: OffreNaming[] = [];
  const arrondi = (x: number) => Math.max(1, Math.round(x * 2) / 2);
  offres.push({ sponsor: noms[0], nom: `${noms[0]} Arena`, montant: arrondi(base * rng.entre(1.05, 1.25)), annees: rng.entier(8, 12) });
  offres.push({ sponsor: noms[1], nom: `${noms[1]} Center`, montant: arrondi(base * rng.entre(1.2, 1.4)), annees: rng.entier(3, 5) });
  offres.push({ sponsor: noms[2], nom: `${propre} by ${noms[2]}`, montant: arrondi(base * rng.entre(0.5, 0.65)), annees: rng.entier(4, 7) });
  if (c)
    offres.unshift({
      sponsor: c.sponsor,
      nom: c.nom,
      montant: arrondi(Math.max(c.montant, base) * rng.entre(1, 1.12)),
      annees: rng.entier(5, 10),
      renouvellement: true,
    });
  return offres;
}

/** Tu signes une offre : la salle change de nom tout de suite (ou garde celui du sponsor qui prolonge). */
export function signerNaming(ligue: Ligue, offre: OffreNaming): void {
  const s = salleDe(ligue, ligue.equipeJoueur);
  const ancien = s.contratNaming;
  if (ancien && !offre.renouvellement) s.anciennes.push({ nom: ancien.nom, de: ancien.debut, a: ligue.saison - 1, ville: s.ville });
  if (!ancien && s.nom !== offre.nom) s.nomPropre ??= s.nom;
  s.nom = offre.nom;
  s.naming = offre.montant;
  s.contratNaming = {
    sponsor: offre.sponsor,
    nom: offre.nom,
    montant: offre.montant,
    debut: offre.renouvellement && ancien ? ancien.debut : ligue.saison,
    jusqua: ligue.saison + offre.annees - 1,
  };
  const e = ligue.equipes.find((x) => x.id === ligue.equipeJoueur)!;
  publier(ligue, {
    type: 'transaction',
    titre: offre.renouvellement ? `${offre.sponsor} prolonge avec les ${e.nom}` : `La salle des ${e.nom} s’appelle désormais ${offre.nom}`,
    texte: `Contrat de ${offre.annees} saisons à ${offre.montant} M$ par an pour les droits de nom.`,
    equipes: [e.id],
    joueurs: [],
    importance: 2,
  });
}

/** Légendes du club dont la salle peut prendre le nom : maillots retirés et membres du Hall of Fame passés par le club. */
export function legendesPourSalle(ligue: Ligue): string[] {
  const id = ligue.equipeJoueur;
  const noms = [...maillotsRetires(ligue, id).map((m) => m.nom), ...(ligue.hallOfFame ?? []).filter((h) => h.equipeId === id).map((h) => h.nom)];
  return [...new Set(noms)].filter((n) => n && !/^[0-9]/.test(n));
}

/** Peut-on renommer la salle maintenant ? Pas pendant un contrat de sponsor (sauf sa dernière saison). */
export function renommagePossible(ligue: Ligue): boolean {
  const c = salleDe(ligue, ligue.equipeJoueur).contratNaming;
  return !c || ligue.saison >= c.jusqua;
}

/** La salle prend le nom d'une légende : hommage aux fans, mais plus de revenus de droits de nom tant qu'il dure. */
export function nommerSalleLegende(ligue: Ligue, nom: string): string | null {
  if (!renommagePossible(ligue)) return 'Le contrat du sponsor court encore : attends sa dernière saison.';
  if (!legendesPourSalle(ligue).includes(nom)) return 'Seule une légende du club peut donner son nom à la salle.';
  const s = salleDe(ligue, ligue.equipeJoueur);
  const c = s.contratNaming;
  if (c) s.anciennes.push({ nom: c.nom, de: c.debut, a: ligue.saison - 1, ville: s.ville });
  else if (s.nom !== `${nom} Arena`) s.anciennes.push({ nom: s.nom, de: s.ouverture, a: ligue.saison - 1, ville: s.ville });
  s.nomPropre ??= s.nom;
  s.nom = `${nom} Arena`;
  s.naming = 0;
  s.contratNaming = undefined;
  s.hommage = { nom, depuis: ligue.saison };
  ligue.coach.popularite = Math.min(100, ligue.coach.popularite + 3); // les fans saluent le geste
  const e = ligue.equipes.find((x) => x.id === ligue.equipeJoueur)!;
  publier(ligue, {
    type: 'evenement',
    titre: `Hommage : la salle des ${e.nom} devient le ${s.nom}`,
    texte: `Les ${e.ville} ${e.nom} renoncent aux droits de nom pour honorer ${nom}, légende du club. Les fans saluent la décision.`,
    equipes: [e.id],
    joueurs: [],
    importance: 2,
  });
  return null;
}

/** Fin de l'hommage : les sponsors peuvent de nouveau faire des offres (dès cette saison). */
export function rouvrirAuxSponsors(ligue: Ligue): void {
  const s = salleDe(ligue, ligue.equipeJoueur);
  delete s.hommage;
  delete s.refusNaming;
}

/** Clubs de l'IA : le contrat de nom va à son terme ; à l'expiration, le sponsor prolonge le plus souvent, sinon un nouveau arrive. */
function namingIA(ligue: Ligue, rng: Aleatoire): void {
  for (const e of ligue.equipes) {
    if (e.id === ligue.equipeJoueur) continue;
    const s = salleDe(ligue, e.id);
    if (s.naming <= 0) continue;
    if (!s.contratNaming) {
      creerContratReel(ligue, s, e.id);
      continue;
    }
    const c = s.contratNaming;
    if (ligue.saison <= c.jusqua) continue;
    if (rng.chance(0.7)) {
      s.contratNaming = { ...c, jusqua: ligue.saison + rng.entier(5, 10) - 1 };
      continue;
    }
    const sponsor = SPONSORS_NAMING[rng.entier(0, SPONSORS_NAMING.length - 1)];
    s.anciennes.push({ nom: c.nom, de: c.debut, a: c.jusqua, ville: s.ville });
    s.nomPropre ??= `${s.ville} Arena`;
    s.nom = `${sponsor} ${rng.chance(0.5) ? 'Arena' : 'Center'}`;
    s.contratNaming = {
      sponsor,
      nom: s.nom,
      montant: Math.round(c.montant * rng.entre(1, 1.2) * 2) / 2,
      debut: ligue.saison,
      jusqua: ligue.saison + rng.entier(8, 12) - 1,
    };
    publier(ligue, {
      type: 'transaction',
      titre: `${e.ville} ${e.nom} : la salle s’appellera ${s.nom}`,
      texte: `Fin du contrat avec ${c.sponsor} : ${sponsor} reprend les droits de nom.`,
      equipes: [e.id],
      joueurs: [],
      importance: 1,
    });
  }
}

/** Tu refuses toutes les offres : la salle garde son nom, nouvelles propositions dans deux saisons. */
export function refuserNaming(ligue: Ligue): void {
  salleDe(ligue, ligue.equipeJoueur).refusNaming = ligue.saison;
}
