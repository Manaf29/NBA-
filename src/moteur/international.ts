import { LIGUE_DEV } from './marque';
// Compétitions internationales (cahier des charges, section 12) : Coupe du monde FIBA, Jeux olympiques,
// EuroBasket. Elles tombent l'été, entre la fin des playoffs et l'intersaison.
// Les sélections mêlent joueurs NBA (selon leur pays) et joueurs locaux inventés.
// Un match ne dépend jamais que des notes : fatigue de la saison, moral, cohésion, entraîneur,
// habitude du jeu FIBA, avantage du terrain et forme du tournoi comptent.

import { bilanTournoiCoach, bonusCoachSelection } from './selection';
import NATIONS from '../data/selections.json';
import { publier } from './actualites';
import { notifier } from './notifications';
import { ORIGINES_INTER, ORIGINES_US, ORIGINE_CANADA } from './noms';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import type { Joueur, Poste } from './types';

export type Competition = 'cdm' | 'jo' | 'euro' | 'americup' | 'afro' | 'asie';
export type Zone = 'europe' | 'ameriques' | 'afrique' | 'asie';

export interface Nation {
  code: string;
  nom: string;
  zone: Zone;
  force: number;
  prenoms?: string[];
  noms?: string[];
}

export const NATIONS_LISTE = NATIONS as Nation[];
const PAR_CODE: Record<string, Nation> = Object.fromEntries(NATIONS_LISTE.map((n) => [n.code, n]));
export const nation = (code: string): Nation | undefined => PAR_CODE[code];

export const INFOS_COMPETITION: Record<Competition, { nom: string; emoji: string; equipes: number; prestige: number }> = {
  cdm: { nom: 'Coupe du monde', emoji: '🌍', equipes: 32, prestige: 0.7 },
  jo: { nom: 'Tournoi mondial d’été', emoji: '🏅', equipes: 12, prestige: 1 },
  euro: { nom: 'Championnat d’Europe', emoji: '🇪🇺', equipes: 24, prestige: 0.55 },
  americup: { nom: 'Championnat des Amériques', emoji: '🌎', equipes: 12, prestige: 0.3 },
  afro: { nom: 'Championnat d’Afrique', emoji: '🌍', equipes: 16, prestige: 0.35 },
  asie: { nom: 'Championnat d’Asie', emoji: '🌏', equipes: 16, prestige: 0.35 },
};

/** Zone d'une compétition continentale (null : compétition mondiale). */
export const ZONE_COMPETITION: Record<Competition, Zone | null> = { cdm: null, jo: null, euro: 'europe', americup: 'ameriques', afro: 'afrique', asie: 'asie' };

/** Drapeau (emoji) à partir du code ISO du pays. */
export function drapeau(code: string): string {
  if (code === 'GB') return '🇬🇧';
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export interface JoueurSelection {
  /** id du joueur NBA, absent pour un joueur local */
  id?: string;
  nom: string;
  poste: Poste;
  general: number;
  age: number;
  /** club (NBA : id d'équipe ; local : « Europe », « Chine »…) */
  club: string;
  mj: number;
  pts: number;
  reb: number;
  ast: number;
  /** rebonds et passes sur 36 minutes (joueurs NBA, d'après leurs stats) */
  r36?: [number, number];
}

export interface EquipeTournoi {
  pays: string;
  force: number;
  joueurs: JoueurSelection[];
  /** joueurs NBA qui ont décliné la convocation */
  forfaits: string[];
}

export interface MatchInter {
  tour: string;
  a: string;
  b: string;
  sa: number;
  sb: number;
  prolongation?: boolean;
  meilleur?: { nom: string; pays: string; pts: number };
}

export interface Tournoi {
  annee: number;
  saison: number;
  comp: Competition;
  hote: string;
  /** co-organisateurs (phase de groupes à domicile) */
  coHotes?: string[];
  equipes: EquipeTournoi[];
  groupes: string[][];
  matchs: MatchInter[];
  /** classement final (pays), du champion au dernier (les éliminés en poules sont classés par bilan) */
  classement: string[];
  mvp?: { nom: string; id?: string; pays: string; ligne: string };
  cinq: { nom: string; id?: string; pays: string }[];
  joue: boolean;
}

export interface EtatInternational {
  tournois: Tournoi[];
  /** compétitions désactivées dans les réglages */
  desactivees?: Competition[];
  /** effets à appliquer aux joueurs NBA une fois l'intersaison ouverte (moral, forme, blessures) */
  effets?: { joueurId: string; moral: number; forme: number; blessure?: number }[];
  /** joueurs que tu gardes au club (convocation refusée), par été : { "2027": [ids] } */
  proteges?: Record<string, string[]>;
}

export function etatInternational(ligue: Ligue): EtatInternational {
  return (ligue.international ??= { tournois: [] });
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * Compétitions d'un été, comme dans la réalité (cycle FIBA de 4 ans) : Coupe du monde (2027, 2031…),
 * JO (2028, 2032…), les championnats continentaux la même année (EuroBasket, AmeriCup, AfroBasket, Asia Cup :
 * 2029, 2033…), et rien en 2030, 2034…
 */
export function competitionsDeLAnnee(annee: number): Competition[] {
  const r = ((annee % 4) + 4) % 4;
  return r === 3 ? ['cdm'] : r === 0 ? ['jo'] : r === 1 ? ['euro', 'americup', 'afro', 'asie'] : [];
}

/** La compétition phare de l'été (null s'il n'y en a pas). */
export function competitionDeLAnnee(annee: number): Competition | null {
  return competitionsDeLAnnee(annee)[0] ?? null;
}

export function competitionActive(ligue: Ligue, comp: Competition): boolean {
  return !(ligue.international?.desactivees ?? []).includes(comp);
}

export function basculerCompetition(ligue: Ligue, comp: Competition): void {
  const e = etatInternational(ligue);
  const d = new Set(e.desactivees ?? []);
  if (d.has(comp)) d.delete(comp);
  else d.add(comp);
  e.desactivees = [...d];
}

/** Hôtes réels déjà désignés ; ensuite, un pays différent à chaque édition. */
const HOTES: Record<string, string> = { 'cdm-2027': 'QA', 'jo-2028': 'US', 'euro-2029': 'ES', 'cdm-2031': 'FR', 'jo-2032': 'AU' };
const CO_HOTES: Record<string, string[]> = { 'euro-2029': ['EE', 'GR', 'SI'] };

export function hote(ligue: Ligue, comp: Competition, annee: number): string {
  const connu = HOTES[`${comp}-${annee}`];
  if (connu) return connu;
  const zone = ZONE_COMPETITION[comp];
  // Pas un pays qui a déjà accueilli cette compétition lors des 3 dernières éditions.
  const recents = (ligue.international?.tournois ?? [])
    .filter((t) => t.comp === comp)
    .slice(-3)
    .map((t) => t.hote);
  const rng = new Aleatoire((hacher(`hote-${comp}-${annee}`) ^ ligue.graine) >>> 0);
  const possibles = NATIONS_LISTE.filter((n) => n.force >= (zone ? 57 : 60) && (!zone || n.zone === zone) && !recents.includes(n.code));
  return possibles[rng.entier(0, possibles.length - 1)].code;
}

/** Refuser (ou accepter de nouveau) la convocation d'un de tes joueurs pour l'été donné. */
export function basculerProtection(ligue: Ligue, joueurId: string, annee: number): void {
  const e = etatInternational(ligue);
  const p = (e.proteges ??= {});
  const k = String(annee);
  const l = new Set(p[k] ?? []);
  if (l.has(joueurId)) l.delete(joueurId);
  else l.add(joueurId);
  p[k] = [...l];
}

export function estProtege(ligue: Ligue, joueurId: string, annee: number): boolean {
  return (ligue.international?.proteges?.[String(annee)] ?? []).includes(joueurId);
}

/**
 * Les listes de joueurs appelés sortent à l'approche des compétitions : une fois la saison régulière finie
 * (play-in, playoffs) et jusqu'à l'été, seulement les années où il y a une compétition.
 */
export function convocationsOuvertes(ligue: Ligue): boolean {
  return ['playin', 'playoffs', 'terminee'].includes(ligue.phase) && competitionsDeLAnnee(ligue.saison).some((c) => competitionActive(ligue, c));
}

/** À la fin de la saison régulière : un message annonce lesquels de tes joueurs sont attendus en sélection cet été. */
export function annoncerPreconvocations(ligue: Ligue): void {
  if (!convocationsOuvertes(ligue)) return;
  const appeles = mesAppelables(ligue);
  if (!appeles.length) return;
  const comp = competitionsDeLAnnee(ligue.saison).find((c) => competitionActive(ligue, c))!;
  notifier(ligue, {
    cat: 'selection',
    titre: `Sélections de l’été : ${appeles.length} de tes joueurs attendu${appeles.length > 1 ? 's' : ''}`,
    texte: `${INFOS_COMPETITION[comp].nom} ${ligue.saison} approche. ${appeles.map((j) => j.nom).join(', ')} : tu peux refuser un départ jusqu’à la fin des playoffs.`,
    page: 'international',
    ancre: 'int-appeles',
  });
}

/** Joueurs de ton effectif qui seraient appelés par leur pays (les 12 meilleurs de leur nation dans la ligue). */
export function mesAppelables(ligue: Ligue): Joueur[] {
  const parPays = new Map<string, Joueur[]>();
  for (const j of Object.values(ligue.joueurs)) {
    if (!j.pays || j.general < 60 || j.age > 37) continue;
    const l = parPays.get(j.pays) ?? [];
    l.push(j);
    parPays.set(j.pays, l);
  }
  const res: Joueur[] = [];
  for (const l of parPays.values()) {
    l.sort((a, b) => b.general - a.general);
    for (const j of l.slice(0, 12)) if (j.equipeId === ligue.equipeJoueur) res.push(j);
  }
  return res.sort((a, b) => b.general - a.general);
}

export function estHote(t: Tournoi, pays: string): boolean {
  return t.hote === pays || (t.coHotes ?? []).includes(pays);
}

// ---------- Joueurs locaux (hors NBA) ----------

function originePour(n: Nation): { prenoms: string[]; noms: string[] } {
  if (n.prenoms && n.noms) return { prenoms: n.prenoms, noms: n.noms };
  if (n.code === 'US') return ORIGINES_US;
  if (n.code === 'CA') return ORIGINE_CANADA;
  const o = ORIGINES_INTER.find((x) => x.pays.includes(n.code));
  if (o) return o;
  const parZone: Record<Zone, string> = { europe: 'LT', ameriques: 'BR', afrique: 'SN', asie: 'AU' };
  return ORIGINES_INTER.find((x) => x.pays.includes(parZone[n.zone]))!;
}

const POSTES: Poste[] = ['PG', 'SG', 'SF', 'PF', 'C'];
const CLUB_LOCAL: Record<Zone, string> = { europe: 'Ligue européenne', ameriques: 'Ligue locale', afrique: 'Ligue africaine', asie: 'Ligue locale' };

/** Les meilleurs joueurs locaux d'un pays (stables sur une génération de 4 ans). */
export function joueursLocaux(n: Nation, annee: number, graine: number, interdits: Set<string> = new Set()): JoueurSelection[] {
  const generation = Math.floor(annee / 4);
  const rng = new Aleatoire((hacher(`locaux-${n.code}-${generation}`) ^ graine) >>> 0);
  const o = originePour(n);
  const pris = new Set<string>();
  const res: JoueurSelection[] = [];
  for (let i = 0; i < 14; i++) {
    let nom = '';
    for (let k = 0; k < 30 && (!nom || pris.has(nom) || interdits.has(nom)); k++)
      nom = `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
    pris.add(nom);
    res.push({
      nom,
      poste: POSTES[i % 5],
      general: Math.round(clamp(rng.normale(n.force - i * 0.7, 2), 45, 78)),
      age: rng.entier(22, 33) + (annee % 4),
      club: n.code === 'US' ? `${LIGUE_DEV}` : CLUB_LOCAL[n.zone],
      mj: 0,
      pts: 0,
      reb: 0,
      ast: 0,
    });
  }
  return res.sort((a, b) => b.general - a.general);
}

// ---------- Convocations ----------

/** Chance qu'un joueur NBA décline : les stars fatiguées et les Américains (réservoir immense) déclinent plus. */
function chanceForfait(ligue: Ligue, j: Joueur, comp: Competition): number {
  let p = 0.07;
  if (j.age >= 32) p += 0.12;
  if (j.general >= 82) p += 0.08;
  const po = ligue.stats.playoffs[j.id];
  if (po && po.mj >= 16) p += 0.12; // longue campagne de playoffs
  // Réservoir immense : les stars américaines boudent souvent la Coupe du monde, beaucoup moins les JO.
  if (j.pays === 'US') p += comp === 'jo' ? 0.15 : j.general >= 84 ? 0.75 : 0.35;
  // AmeriCup, AfroBasket, Asia Cup : les joueurs NBA y vont rarement (calendrier, assurances).
  if (comp === 'americup' || comp === 'afro' || comp === 'asie') p += 0.45 + (j.general >= 78 ? 0.25 : 0);
  return clamp(p * (1.6 - INFOS_COMPETITION[comp].prestige), 0, 0.97);
}

export function convoquer(ligue: Ligue, code: string, comp: Competition, annee: number, rng: Aleatoire): EquipeTournoi {
  const n = nation(code)!;
  const nba = Object.values(ligue.joueurs)
    .filter((j) => j.pays === code && j.age <= 37 && !(j.blessure && j.blessure.joursRestants > 25))
    .sort((a, b) => b.general - a.general);
  const forfaits: string[] = [];
  const retenus: JoueurSelection[] = [];
  const proteges = new Set(ligue.international?.proteges?.[String(annee)] ?? []);
  for (const j of nba) {
    if (retenus.length >= 12 || j.general < 60) break;
    if (proteges.has(j.id)) continue;
    if (rng.chance(chanceForfait(ligue, j, comp))) {
      if (j.general >= 80) forfaits.push(j.id);
      continue;
    }
    const r = j.reference;
    const r36: [number, number] | undefined = r && r.min > 5 ? [(r.reb / r.min) * 36, (r.pas / r.min) * 36] : undefined;
    retenus.push({ id: j.id, nom: j.nom, poste: j.poste, general: j.general, age: j.age, club: j.equipeId, mj: 0, pts: 0, reb: 0, ast: 0, r36 });
  }
  // On complète avec les meilleurs joueurs locaux.
  const locaux = joueursLocaux(n, annee, ligue.graine, new Set(Object.values(ligue.joueurs).map((j) => j.nom)));
  const joueurs = [...retenus, ...locaux].sort((a, b) => b.general - a.general).slice(0, 12);
  return { pays: code, force: 0, joueurs, forfaits };
}

// ---------- Force d'une sélection ----------

const POIDS = [0.16, 0.14, 0.13, 0.12, 0.11, 0.1, 0.08, 0.07, 0.05, 0.04];

/** Valeur du jour d'un joueur : sa note, corrigée par la fatigue de la saison et son moral. */
function valeurJoueur(ligue: Ligue, s: JoueurSelection): number {
  if (!s.id) return s.general;
  const j = ligue.joueurs[s.id];
  if (!j) return s.general;
  let v = s.general;
  const po = ligue.stats.playoffs[j.id];
  if (po && po.mj >= 16) v -= 1.5;
  else if (po && po.mj >= 10) v -= 0.7;
  v += (j.moral - 60) / 25;
  if (j.age >= 34) v -= 1;
  return v;
}

export function forceSelection(ligue: Ligue, e: EquipeTournoi, tournoisPrecedents: Tournoi[]): number {
  const valeurs = e.joueurs.map((s) => valeurJoueur(ligue, s)).sort((a, b) => b - a);
  let f = valeurs.slice(0, 10).reduce((s, v, i) => s + v * POIDS[i], 0) / POIDS.reduce((a, b) => a + b, 0);
  // Cohésion : les joueurs qui ont déjà joué ensemble sous ce maillot.
  const avant = tournoisPrecedents.at(-1)?.equipes.find((x) => x.pays === e.pays);
  if (avant) {
    const communs = e.joueurs.filter((s) => avant.joueurs.some((a) => a.nom === s.nom)).length;
    f += Math.min(1.5, communs * 0.2);
  }
  // Habitude du jeu FIBA : les sélections bâties sur des joueurs d'Europe et d'ailleurs connaissent les règles.
  const partNba = e.joueurs.filter((s) => s.id).length / e.joueurs.length;
  f += (1 - partNba) * 2.5;
  return Math.round(f * 10) / 10;
}

// ---------- Qualifiés ----------

/** Les qualifiés : quotas par zone, l'hôte toujours qualifié. */
function qualifies(comp: Competition, h: string, coHotes: string[], forces: Record<string, number>, rng: Aleatoire): string[] {
  const zc = ZONE_COMPETITION[comp];
  const quotas: Record<Zone, number> =
    comp === 'cdm'
      ? { europe: 12, ameriques: 7, afrique: 5, asie: 8 }
      : comp === 'jo'
        ? { europe: 5, ameriques: 3, afrique: 1, asie: 2 }
        : { europe: 0, ameriques: 0, afrique: 0, asie: 0, [zc!]: INFOS_COMPETITION[comp].equipes };
  const liste = [h, ...coHotes.filter((c) => c !== h)];
  const nbHotes = liste.length;
  const zoneHote = nation(h)!.zone;
  for (const z of Object.keys(quotas) as Zone[]) {
    const quota = quotas[z] - (z === zoneHote && comp !== 'jo' ? nbHotes : 0);
    const candidats = NATIONS_LISTE.filter((n) => n.zone === z && !liste.includes(n.code))
      // Les qualifications ont leur part d'aléa.
      .map((n) => ({ c: n.code, s: forces[n.code] + rng.normale(0, 1.5) }))
      .sort((a, b) => b.s - a.s);
    liste.push(...candidats.slice(0, quota).map((x) => x.c));
  }
  if (comp === 'jo' && liste.length < 12) {
    // JO : 12 équipes, l'hôte en plus des quotas ; on complète par les meilleures restantes.
    const reste = NATIONS_LISTE.filter((n) => !liste.includes(n.code)).sort((a, b) => forces[b.code] - forces[a.code]);
    liste.push(...reste.slice(0, 12 - liste.length).map((n) => n.code));
  }
  return liste.slice(0, INFOS_COMPETITION[comp].equipes);
}

/** Prépare les compétitions de l'été (convocations, groupes) : aucune si l'été est vide ou si elles sont désactivées. */
export function preparerTournois(ligue: Ligue): Tournoi[] {
  const annee = ligue.saison; // saison 2027 = 2026-27 : l'été qui suit, c'est 2027
  return competitionsDeLAnnee(annee)
    .filter((c) => competitionActive(ligue, c))
    .map((c) => preparerCompetition(ligue, c, annee));
}

/** La compétition phare de l'été (compatibilité). */
export function preparerTournoi(ligue: Ligue): Tournoi | null {
  return preparerTournois(ligue)[0] ?? null;
}

/** Tournois de l'été en cours (préparés, joués ou non). */
export function tournoisDeLEte(ligue: Ligue): Tournoi[] {
  return (ligue.international?.tournois ?? []).filter((t) => t.annee === ligue.saison);
}

function preparerCompetition(ligue: Ligue, comp: Competition, annee: number): Tournoi {
  const etat = etatInternational(ligue);
  const existant = etat.tournois.find((t) => t.annee === annee && t.comp === comp);
  if (existant) return existant;
  const rng = new Aleatoire((hacher(`tournoi-${comp}-${annee}`) ^ ligue.graine) >>> 0);
  const h = hote(ligue, comp, annee);
  const coHotes = CO_HOTES[`${comp}-${annee}`] ?? [];
  const precedents = etat.tournois.filter((t) => t.joue);
  const zone = ZONE_COMPETITION[comp];
  // Force estimée de toutes les nations, puis les qualifiés.
  const selections: Record<string, EquipeTournoi> = {};
  const forces: Record<string, number> = {};
  for (const n of NATIONS_LISTE) {
    if (zone && n.zone !== zone) continue;
    selections[n.code] = convoquer(ligue, n.code, comp, annee, rng);
    forces[n.code] = forceSelection(ligue, selections[n.code], precedents);
    selections[n.code].force = forces[n.code];
  }
  const qual = qualifies(comp, h, coHotes, forces, rng);
  // Groupes en serpentin selon la force.
  const tries = [...qual].sort((a, b) => forces[b] - forces[a]);
  const nbGroupes = qual.length === 32 ? 8 : qual.length === 12 ? 3 : 4;
  const groupes: string[][] = Array.from({ length: nbGroupes }, () => []);
  tries.forEach((c, i) => {
    const ligne = Math.floor(i / nbGroupes);
    const g = ligne % 2 === 0 ? i % nbGroupes : nbGroupes - 1 - (i % nbGroupes);
    groupes[g].push(c);
  });
  const t: Tournoi = {
    annee,
    saison: ligue.saison,
    comp,
    hote: h,
    ...(coHotes.length ? { coHotes } : {}),
    equipes: qual.map((c) => selections[c]),
    groupes,
    matchs: [],
    classement: [],
    cinq: [],
    joue: false,
  };
  etat.tournois.push(t);
  // Mes joueurs convoqués : un message pour chacun (la décision de refuser n'est plus possible).
  const NOMS = INFOS_COMPETITION[comp]?.nom ?? 'la compétition';
  for (const e of t.equipes)
    for (const s of e.joueurs)
      if (s.id && ligue.joueurs[s.id]?.equipeId === ligue.equipeJoueur)
        notifier(ligue, {
          cat: 'selection',
          titre: `${s.nom} convoqué par ${nation(e.pays)?.nom ?? e.pays}`,
          texte: `${s.nom} part avec sa sélection pour ${NOMS} ${annee}. Il reviendra avec de la fatigue en plus (et un risque de blessure) ; les joueurs que tu as refusés avant les convocations restent au club.`,
          joueurId: s.id,
          page: 'international',
        });
  return t;
}

// ---------- Matchs ----------

function jouerMatch(t: Tournoi, a: string, b: string, tour: string, forme: Record<string, number>, rng: Aleatoire, eliminatoire: boolean): MatchInter {
  const ea = t.equipes.find((e) => e.pays === a)!;
  const eb = t.equipes.find((e) => e.pays === b)!;
  const dom = (p: string) => (p === t.hote ? 2.5 : estHote(t, p) ? 1.8 : 0);
  const terrain = dom(a) - dom(b);
  const ecart = (ea.force + forme[a] - eb.force - forme[b]) * 1.35 + terrain;
  let marge = Math.round(rng.normale(ecart, 10.5));
  let prolongation = false;
  if (marge === 0 || (Math.abs(marge) <= 1 && rng.chance(0.4))) {
    prolongation = true;
    marge = (rng.chance(0.5 + clamp(ecart / 40, -0.3, 0.3)) ? 1 : -1) * rng.entier(1, 7);
  }
  const total = Math.round(rng.normale(162, 13)) + (prolongation ? 14 : 0);
  const sa = Math.round((total + marge) / 2);
  const sb = sa - marge;
  const meilleurs = [distribuer(ea, sa, rng), distribuer(eb, sb, rng)];
  const top = meilleurs.flat().sort((x, y) => y.pts - x.pts)[0];
  void eliminatoire;
  return { tour, a, b, sa, sb, prolongation, meilleur: top };
}

/** Répartit les points, rebonds et passes d'une équipe sur sa rotation. */
function distribuer(e: EquipeTournoi, points: number, rng: Aleatoire): { nom: string; pays: string; pts: number }[] {
  const rotation = [...e.joueurs].sort((a, b) => b.general - a.general).slice(0, 10);
  const brut = rotation.map((s, i) => Math.pow(Math.max(2, s.general - 52), 1.35) * (i < 5 ? 1.25 : i < 8 ? 0.8 : 0.4) * Math.max(0.3, rng.normale(1, 0.28)));
  // Personne ne prend plus d'un tiers des points (le jeu FIBA partage davantage le ballon).
  const total = brut.reduce((a, b) => a + b, 0);
  const poids = brut.map((p) => Math.min(p, total * 0.3));
  const somme = poids.reduce((a, b) => a + b, 0);
  const res: { nom: string; pays: string; pts: number }[] = [];
  rotation.forEach((s, i) => {
    const pts = Math.round((points * poids[i]) / somme);
    const grand = s.poste === 'C' || s.poste === 'PF';
    const meneur = s.poste === 'PG';
    const minutes = i < 5 ? 27 : i < 8 ? 17 : 9;
    const [reb36, ast36] = s.r36 ?? [(grand ? 9 : 4.5) * (s.general / 72), (meneur ? 7 : 2.5) * (s.general / 72)];
    s.mj++;
    s.pts += pts;
    // Matchs FIBA de 40 minutes, un peu moins de possessions qu'en NBA.
    s.reb += Math.max(0, Math.round(rng.normale((reb36 * minutes * 0.92) / 36, 1.5)));
    s.ast += Math.max(0, Math.round(rng.normale((ast36 * minutes * 0.92) / 36, 1.2)));
    res.push({ nom: s.nom, pays: e.pays, pts });
  });
  return res;
}

const vainqueur = (m: MatchInter) => (m.sa > m.sb ? m.a : m.b);
const perdant = (m: MatchInter) => (m.sa > m.sb ? m.b : m.a);

/** Classement d'un groupe : victoires, puis différence de points. */
function classerGroupe(groupe: string[], matchs: MatchInter[]): { pays: string; v: number; diff: number }[] {
  const lignes = groupe.map((pays) => ({ pays, v: 0, diff: 0 }));
  for (const m of matchs) {
    const la = lignes.find((l) => l.pays === m.a);
    const lb = lignes.find((l) => l.pays === m.b);
    if (!la || !lb) continue;
    if (m.sa > m.sb) la.v++;
    else lb.v++;
    la.diff += m.sa - m.sb;
    lb.diff += m.sb - m.sa;
  }
  return lignes.sort((x, y) => y.v - x.v || y.diff - x.diff);
}

export function classementGroupe(t: Tournoi, i: number) {
  return classerGroupe(
    t.groupes[i],
    t.matchs.filter((m) => m.tour === `Groupe ${String.fromCharCode(65 + i)}`),
  );
}

/** Dispute toute la compétition : poules, puis élimination directe jusqu'à la finale et la petite finale. */
export function disputerTournoi(ligue: Ligue, t: Tournoi): void {
  if (t.joue) return;
  const rng = new Aleatoire((hacher(`jeu-${t.comp}-${t.annee}`) ^ ligue.graine) >>> 0);
  const forme: Record<string, number> = {};
  for (const e of t.equipes) forme[e.pays] = rng.normale(0, 1.2) + bonusCoachSelection(ligue, e);
  const matchs: MatchInter[] = [];
  // Phase de groupes : chacun contre chacun.
  const classements = t.groupes.map((g, i) => {
    const tour = `Groupe ${String.fromCharCode(65 + i)}`;
    const ms: MatchInter[] = [];
    for (let x = 0; x < g.length; x++) for (let y = x + 1; y < g.length; y++) ms.push(jouerMatch(t, g[x], g[y], tour, forme, rng, false));
    matchs.push(...ms);
    return classerGroupe(g, ms);
  });
  // Qualifiés pour la phase finale (8 au JO, 16 sinon).
  let tableau: string[];
  if (t.groupes.length === 3) {
    const troisiemes = classements.map((c) => c[2]).sort((a, b) => b.v - a.v || b.diff - a.diff);
    const q = [...classements.map((c) => c[0]), ...classements.map((c) => c[1]), troisiemes[0], troisiemes[1]];
    tableau = [q[0], q[7], q[3], q[4], q[1], q[6], q[2], q[5]].map((l) => l.pays);
  } else if (t.groupes.length === 4 && t.groupes[0].length === 4) {
    // 16 équipes en 4 poules : les deux premiers en quarts (1er contre 2e d'une autre poule).
    const c = classements;
    tableau = [c[0][0], c[1][1], c[2][0], c[3][1], c[1][0], c[0][1], c[3][0], c[2][1]].map((l) => l.pays);
  } else if (t.groupes.length === 8) {
    // 1er d'un groupe contre 2e d'un autre.
    tableau = [];
    for (let i = 0; i < 8; i += 2) tableau.push(classements[i][0].pays, classements[i + 1][1].pays, classements[i + 1][0].pays, classements[i][1].pays);
  } else {
    // EuroBasket : 4 premiers de chaque groupe de 6.
    tableau = [];
    for (let i = 0; i < 4; i += 2) {
      const [a, b] = [classements[i], classements[i + 1]];
      tableau.push(a[0].pays, b[3].pays, b[1].pays, a[2].pays, b[0].pays, a[3].pays, a[1].pays, b[2].pays);
    }
  }
  const elimines: string[][] = [];
  const nomsTours: Record<number, string> = { 16: 'Huitièmes de finale', 8: 'Quarts de finale', 4: 'Demi-finales', 2: 'Finale' };
  let demiPerdants: string[] = [];
  while (tableau.length > 1) {
    const tour = nomsTours[tableau.length];
    const suivants: string[] = [];
    const perdus: string[] = [];
    for (let i = 0; i < tableau.length; i += 2) {
      const m = jouerMatch(t, tableau[i], tableau[i + 1], tour, forme, rng, true);
      matchs.push(m);
      suivants.push(vainqueur(m));
      perdus.push(perdant(m));
    }
    if (tableau.length === 4) demiPerdants = perdus;
    else elimines.unshift(perdus);
    tableau = suivants;
  }
  const finale = matchs.at(-1)!;
  const petite = jouerMatch(t, demiPerdants[0], demiPerdants[1], 'Match pour la 3e place', forme, rng, true);
  matchs.push(petite);
  // Classement final : or, argent, bronze, 4e, puis tour par tour (par force à tour égal), puis les poules.
  const enPhaseFinale = new Set([finale.a, finale.b, ...demiPerdants, ...elimines.flat()]);
  const bilanTotal = (p: string) => {
    let v = 0;
    let diff = 0;
    for (const m of matchs) {
      if (m.a === p) {
        v += m.sa > m.sb ? 1 : 0;
        diff += m.sa - m.sb;
      } else if (m.b === p) {
        v += m.sb > m.sa ? 1 : 0;
        diff += m.sb - m.sa;
      }
    }
    return v * 1000 + diff;
  };
  t.classement = [
    vainqueur(finale),
    perdant(finale),
    vainqueur(petite),
    perdant(petite),
    ...elimines.flatMap((g) => [...g].sort((a, b) => bilanTotal(b) - bilanTotal(a))),
    ...t.equipes
      .map((e) => e.pays)
      .filter((p) => !enPhaseFinale.has(p))
      .sort((a, b) => bilanTotal(b) - bilanTotal(a)),
  ];
  t.matchs = matchs;
  // MVP et cinq idéal : production par match, avec un bonus pour le parcours de l'équipe.
  const tous = t.equipes.flatMap((e) => e.joueurs.filter((s) => s.mj >= 3).map((s) => ({ s, pays: e.pays })));
  const note = (x: { s: JoueurSelection; pays: string }) => {
    const rang = t.classement.indexOf(x.pays);
    return (x.s.pts + x.s.reb * 0.8 + x.s.ast * 1.1) / x.s.mj + (rang === 0 ? 4 : rang <= 3 ? 2 : rang <= 7 ? 0.5 : -2);
  };
  const tri = [...tous].sort((a, b) => note(b) - note(a));
  const f1 = (x: number) => x.toFixed(1).replace('.', ',');
  const ligne = (s: JoueurSelection) => `${f1(s.pts / s.mj)} pts · ${f1(s.reb / s.mj)} reb · ${f1(s.ast / s.mj)} pd`;
  if (tri[0]) t.mvp = { nom: tri[0].s.nom, id: tri[0].s.id, pays: tri[0].pays, ligne: ligne(tri[0].s) };
  t.cinq = tri.slice(0, 5).map((x) => ({ nom: x.s.nom, id: x.s.id, pays: x.pays }));
  t.joue = true;
  effetsSurLesJoueurs(ligue, t, rng);
  annoncer(ligue, t);
  bilanTournoiCoach(ligue, t);
  // Les anciens tournois perdent le détail des effectifs (sauvegarde légère), sauf les médaillés.
  const etat = etatInternational(ligue);
  for (const ancien of etat.tournois.slice(0, -6)) {
    ancien.equipes = ancien.equipes.map((e) => (ancien.classement.indexOf(e.pays) <= 2 ? e : { ...e, joueurs: e.joueurs.filter((s) => s.id), forfaits: [] }));
  }
}

/** Médaille d'une nation dans un tournoi (1 or, 2 argent, 3 bronze) ou rang. */
export function rangNation(t: Tournoi, pays: string): number {
  return t.classement.indexOf(pays) + 1;
}

export const MEDAILLE = ['', 'Or ·', 'Argent ·', 'Bronze ·'];

function effetsSurLesJoueurs(ligue: Ligue, t: Tournoi, rng: Aleatoire): void {
  const etat = etatInternational(ligue);
  const effets = (etat.effets = etat.effets ?? []);
  for (const e of t.equipes) {
    const rang = rangNation(t, e.pays);
    for (const s of e.joueurs) {
      if (!s.id || !ligue.joueurs[s.id]) continue;
      // Une médaille regonfle, une élimination précoce pèse un peu ; un long tournoi fatigue.
      const moral = rang === 1 ? 8 : rang <= 3 ? 5 : rang <= 8 ? 1 : -2;
      const forme = (rang <= 3 ? 1 : 0) - (s.mj >= 7 ? 1 : 0);
      let blessure: number | undefined;
      for (let k = 0; k < s.mj; k++) if (rng.chance(0.006)) blessure = rng.entier(6, 35);
      effets.push({ joueurId: s.id, moral, forme, blessure });
    }
  }
}

/** Appelé à la fin de l'ouverture de l'intersaison (après la remise à zéro du moral et de la forme). */
export function appliquerEffetsInternationaux(ligue: Ligue): void {
  const etat = ligue.international;
  if (!etat?.effets?.length) return;
  for (const x of etat.effets) {
    const j = ligue.joueurs[x.joueurId];
    if (!j) continue;
    j.moral = clamp(j.moral + x.moral, 20, 95);
    j.forme = clamp(j.forme + x.forme, -10, 10);
    if (x.blessure && !j.blessure && ligue.reglages?.blessures !== false) j.blessure = { nom: 'Blessure en sélection', joursRestants: x.blessure };
  }
  etat.effets = [];
}

function annoncer(ligue: Ligue, t: Tournoi): void {
  const info = INFOS_COMPETITION[t.comp];
  const nom = (c: string) => `${drapeau(c)} ${nation(c)!.nom}`;
  const finale = t.matchs.find((m) => m.tour === 'Finale')!;
  const or = t.classement[0];
  const equipeOr = t.equipes.find((e) => e.pays === or)!;
  const nbaOr = equipeOr.joueurs.filter((s) => s.id).map((s) => s.id!);
  publier(ligue, {
    type: 'evenement',
    titre: `${info.emoji} ${info.nom} ${t.annee} : ${nom(or)} sacré${estHote(t, t.classement[0]) ? ' à domicile' : ''}`,
    texte:
      `En finale, ${nom(finale.a)} ${finale.sa}-${finale.sb} ${nom(finale.b)}${finale.prolongation ? ' (après prolongation)' : ''}. ` +
      `Bronze pour ${nom(t.classement[2])}. ` +
      (t.mvp ? `MVP : ${t.mvp.nom} (${t.mvp.ligne}).` : ''),
    equipes: [...new Set(nbaOr.map((id) => ligue.joueurs[id]?.equipeId).filter((x): x is string => !!x))].slice(0, 4),
    joueurs: nbaOr.slice(0, 6),
    importance: 3,
  });
  // Mes joueurs sélectionnés.
  const mes = t.equipes.flatMap((e) => e.joueurs.filter((s) => s.id && ligue.joueurs[s.id]?.equipeId === ligue.equipeJoueur).map((s) => ({ s, e })));
  if (mes.length) {
    publier(ligue, {
      type: 'evenement',
      titre: `Tes joueurs à la ${info.nom}`,
      texte: mes
        .map(({ s, e }) => {
          const r = rangNation(t, e.pays);
          return `${s.nom} (${nation(e.pays)!.nom}) : ${r <= 3 ? `médaille ${['', 'd’or', 'd’argent', 'de bronze'][r]}` : `${r}e`}, ${(s.pts / Math.max(1, s.mj)).toFixed(1).replace('.', ',')} pts`;
        })
        .join(' · '),
      equipes: [ligue.equipeJoueur],
      joueurs: mes.map((x) => x.s.id!),
      importance: 2,
    });
  }
}

/** Parcours international d'un joueur NBA (tournois disputés dans la partie). */
export function carriereInternationale(ligue: Ligue, joueurId: string): { t: Tournoi; e: EquipeTournoi; s: JoueurSelection; rang: number }[] {
  const res: { t: Tournoi; e: EquipeTournoi; s: JoueurSelection; rang: number }[] = [];
  for (const t of ligue.international?.tournois ?? []) {
    if (!t.joue) continue;
    for (const e of t.equipes) {
      const s = e.joueurs.find((x) => x.id === joueurId);
      if (s) res.push({ t, e, s, rang: rangNation(t, e.pays) });
    }
  }
  return res;
}
