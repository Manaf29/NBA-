// Loterie et draft : une classe de prospects inventés chaque année, au potentiel caché.
// L'IA drafte selon ses recruteurs (perception imparfaite), sa vision (talent tout de suite ou potentiel)
// et ses besoins (pas de bon meneur → elle vise un meneur).

import { seuilsCap } from './contrats';
import { SUIVENT_GENERAL, ajusterVersNote, generalCalcule } from './editeur';
import { AGENT_LIBRE, envoyerEtranger } from './intersaison';
import { COLLEGES, ORIGINES_INTER, ORIGINES_US, ORIGINE_CANADA, PREPAS, type Origine } from './noms';
import { noteEquipe, part3Attendue } from './notes';
import { Aleatoire, bruitStable, hacher } from './rng';
import { dernierJourSaison } from './saison';
import type { Ligue } from './saison';
import type { CleAttribut, Joueur, Poste } from './types';

export type SystemeLoterie = 'nba2019' | 'ancien' | '321';

export const LIBELLE_LOTERIE: Record<SystemeLoterie, string> = {
  nba2019: 'Système 2019 (14 % pour les 3 pires, 4 choix tirés)',
  ancien: 'Ancien système (avant 2019, 25 % pour le pire, 3 choix tirés)',
  '321': '« 3-2-1 Lottery » à 16 équipes (version du jeu)',
};

export type TypeOrigine = 'college' | 'international' | 'prepa';

export interface Prospect {
  joueur: Joueur;
  origine: TypeOrigine;
  /** Ce que disent les experts (consensus des recruteurs) : note et potentiel estimés. */
  noteVue: number;
  potVue: number;
  /** Rang dans le classement des experts (1 = meilleur prospect annoncé). */
  rangExperts: number;
}

export interface ChoixDraft {
  numero: number;
  tour: 1 | 2;
  /** équipe qui choisit (propriétaire du choix) */
  equipeId: string;
  /** équipe dont le bilan a donné ce choix, si différente */
  origine?: string;
  joueurId?: string;
}

export interface LigneLoterie {
  equipeId: string;
  /** rang du bilan (1 = pire bilan) */
  rangBilan: number;
  v: number;
  d: number;
  /** chances d'obtenir le 1er choix, en % */
  chances: number;
  /** choix obtenu après la loterie */
  numero: number;
}

/** Une draft passée, telle qu'elle s'est déroulée. */
export interface DraftArchivee {
  saison: number;
  choix: {
    numero: number;
    tour: number;
    equipeId: string;
    joueurId: string;
    nom: string;
    poste: Poste;
    age: number;
    note: number;
    rangExperts: number;
    formation?: string;
  }[];
}

export interface EtatDraft {
  saison: number;
  systeme: SystemeLoterie;
  loterie: LigneLoterie[] | null;
  ordre: ChoixDraft[];
  prospects: Prospect[];
  termine: boolean;
  /** après la draft : non draftés restés agents libres / partis à l'étranger */
  nonDraftes?: { restes: number; partis: number };
}

// ---------------------------------------------------------------------------------------------
// Ordre de draft et loterie

function bilans(ligue: Ligue): Record<string, { v: number; d: number }> {
  const b: Record<string, { v: number; d: number }> = {};
  for (const e of ligue.equipes) b[e.id] = { v: 0, d: 0 };
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    const domGagne = r.scoreDom > r.scoreExt;
    b[r.domicile][domGagne ? 'v' : 'd']++;
    b[r.exterieur][domGagne ? 'd' : 'v']++;
  }
  return b;
}

/** Équipes du pire au meilleur bilan (égalités départagées au hasard, stable pour la saison). */
function ordreBilans(ligue: Ligue): string[] {
  const b = bilans(ligue);
  const pct = (id: string) => b[id].v / Math.max(1, b[id].v + b[id].d);
  return ligue.equipes.map((e) => e.id).sort((x, y) => pct(x) - pct(y) || bruitStable(x, String(ligue.saison)) - bruitStable(y, String(ligue.saison)));
}

function equipesEnPlayoffs(ligue: Ligue): Set<string> {
  return new Set(ligue.series.filter((s) => s.tour === 1).flatMap((s) => [s.haut, s.bas]));
}

/** Chances (en ‰) pour le 1er choix selon le rang du bilan et le système. */
const CHANCES_2019 = [140, 140, 140, 125, 105, 90, 75, 60, 45, 30, 20, 15, 10, 5];
const CHANCES_ANCIEN = [250, 199, 156, 119, 88, 63, 43, 28, 17, 11, 8, 7, 6, 5];
// Version du jeu de la « 3-2-1 » : 16 équipes ; les 3 pires ont 2 boules, les suivantes 3, puis 2 et 1.
const BOULES_321 = [2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 1, 1, 1];

/** Les équipes de la loterie, leurs poids et le nombre de choix tirés au sort. */
function lotLoterie(ligue: Ligue, systeme: SystemeLoterie): { lot: string[]; poids: number[]; tires: number } {
  const tous = ordreBilans(ligue);
  const playoffs = equipesEnPlayoffs(ligue);
  const horsPlayoffs = tous.filter((id) => !playoffs.has(id));
  const enPlayoffs = tous.filter((id) => playoffs.has(id));
  let lot: string[];
  let poids: number[];
  let tires: number;
  if (systeme === '321') {
    // 14 équipes hors playoffs + les 2 têtes de série n°8 (passées par le play-in) les moins bien classées.
    const huitiemes = enPlayoffs.filter((id) => ligue.seeds[id] === 8);
    lot = [...horsPlayoffs, ...huitiemes].slice(0, 16);
    poids = lot.map((_, i) => BOULES_321[i] ?? 1);
    tires = 4;
  } else {
    // Toutes les équipes hors playoffs : 14 à 30 équipes, 16 à 32 (les deux dernières places à 0,5 %).
    lot = horsPlayoffs.slice(0, Math.max(14, Math.min(16, horsPlayoffs.length)));
    poids = lot.map((_, i) => (systeme === 'ancien' ? CHANCES_ANCIEN : CHANCES_2019)[i] ?? 5);
    tires = systeme === 'ancien' ? 3 : 4;
  }
  return { lot, poids, tires };
}

/** Avant le tirage : les équipes en lice et leurs chances d'obtenir le 1er choix (en %). */
export function candidatsLoterie(ligue: Ligue, systeme: SystemeLoterie): { equipeId: string; chances: number; v: number; d: number; tires: number }[] {
  const { lot, poids, tires } = lotLoterie(ligue, systeme);
  const b = bilans(ligue);
  const total = poids.reduce((a, c) => a + c, 0);
  return lot.map((id, i) => ({ equipeId: id, chances: Math.round((poids[i] / total) * 1000) / 10, v: b[id].v, d: b[id].d, tires }));
}

/**
 * Ordre de la draft. `imposes` : les équipes que le commissaire a décidé de placer aux premiers rangs (n°1, n°2…),
 * en toute discrétion ; les autres choix tirés restent au hasard.
 */
export function ordreDraft(
  ligue: Ligue,
  systeme: SystemeLoterie,
  rng: Aleatoire,
  imposes: (string | undefined)[] = [],
): { loterie: LigneLoterie[]; ordre: ChoixDraft[] } {
  const b = bilans(ligue);
  const tous = ordreBilans(ligue);
  const { lot, poids, tires } = lotLoterie(ligue, systeme);
  const total = poids.reduce((a, c) => a + c, 0);
  const restants = [...lot];
  const poidsRestants = [...poids];
  const gagnants: string[] = [];
  for (let k = 0; k < tires; k++) {
    const force = imposes[k] ? restants.indexOf(imposes[k]!) : -1;
    const i = force >= 0 ? force : rng.indexPondere(poidsRestants);
    gagnants.push(restants[i]);
    restants.splice(i, 1);
    poidsRestants.splice(i, 1);
  }
  const ordreLoterie = [...gagnants, ...restants];
  const loterie: LigneLoterie[] = lot.map((id, i) => ({
    equipeId: id,
    rangBilan: i + 1,
    v: b[id].v,
    d: b[id].d,
    chances: Math.round((poids[i] / total) * 1000) / 10,
    numero: ordreLoterie.indexOf(id) + 1,
  }));
  const premierTour = [...ordreLoterie, ...tous.filter((id) => !lot.includes(id))];
  // Les choix échangés reviennent à leur propriétaire.
  const proprio = (origine: string, tour: 1 | 2) =>
    ligue.choix?.find((c) => c.saison === ligue.saison && c.tour === tour && c.origine === origine)?.proprietaire ?? origine;
  const ligne = (origine: string, numero: number, tour: 1 | 2): ChoixDraft => {
    const equipeId = proprio(origine, tour);
    return equipeId === origine ? { numero, tour, equipeId } : { numero, tour, equipeId, origine };
  };
  const ordre: ChoixDraft[] = [...premierTour.map((id, i) => ligne(id, i + 1, 1)), ...tous.map((id, i) => ligne(id, premierTour.length + 1 + i, 2))];
  return { loterie, ordre };
}

// ---------------------------------------------------------------------------------------------
// Génération de la classe de prospects

/**
 * Note visée selon le rang attendu, pour une classe moyenne : n°1 vers 76, loterie autour de 70,
 * fin de 1er tour vers 63, 2e tour à 60 et moins. Un rookie à 80 dès son arrivée reste exceptionnel.
 */
const CIBLE_RANG: [number, number][] = [
  [1, 76],
  [2, 75],
  [3, 74],
  [5, 72.5],
  [10, 70],
  [14, 68.5],
  [20, 66],
  [30, 63],
  [45, 60],
  [60, 58],
  [80, 55],
];

/** Aucun rookie ne dépasse ce potentiel, même un générationnel. */
export const POTENTIEL_MAX_ROOKIE = 95;
/** Au-delà de ce potentiel, il devient de plus en plus rare (futurs All-Stars). */
const SEUIL_POTENTIEL_RARE = 86;

function interpoler(appuis: [number, number][], x: number): number {
  if (x <= appuis[0][0]) return appuis[0][1];
  for (let i = 1; i < appuis.length; i++) {
    const [x1, y1] = appuis[i];
    if (x <= x1) {
      const [x0, y0] = appuis[i - 1];
      return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
    }
  }
  return appuis[appuis.length - 1][1];
}

const GAIN_AGE: Record<number, number> = { 18: 11, 19: 10, 20: 8.5, 21: 6.5, 22: 5, 23: 3.5 };
const TAILLE_POSTE: Record<Poste, [number, number]> = { PG: [185, 196], SG: [191, 201], SF: [198, 206], PF: [203, 211], C: [208, 221] };
const PHYSIQUE: CleAttribut[] = ['vitesse', 'detente', 'force', 'endurance'];
const borne = (x: number, min = 25, max = 99) => Math.max(min, Math.min(max, Math.round(x)));

function choisirDans<T>(rng: Aleatoire, l: T[]): T {
  return l[rng.entier(0, l.length - 1)];
}

function slug(t: string): string {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function identite(rng: Aleatoire, nomsPris: Set<string>): { nom: string; pays: string; formation: string; origine: TypeOrigine; age: number } {
  const t = rng.suivant();
  let o: Origine;
  let origine: TypeOrigine;
  let formation: string;
  let age: number;
  if (t < 0.62) {
    origine = 'college';
    o = rng.chance(0.08) ? ORIGINE_CANADA : ORIGINES_US;
    formation = choisirDans(rng, COLLEGES);
    age = choisirDans(rng, [19, 19, 19, 20, 20, 21, 21, 22, 22, 23]);
  } else if (t < 0.9) {
    origine = 'international';
    o = choisirDans(rng, ORIGINES_INTER);
    formation = choisirDans(rng, o.clubs);
    age = choisirDans(rng, [19, 19, 20, 20, 21, 22]);
  } else {
    origine = 'prepa';
    formation = choisirDans(rng, PREPAS);
    o = formation === 'NBA Academy Africa' ? ORIGINES_INTER[5] : ORIGINES_US;
    age = 19;
  }
  let nom = '';
  for (let essai = 0; essai < 20; essai++) {
    nom = `${choisirDans(rng, o.prenoms)} ${choisirDans(rng, o.noms)}`;
    if (!nomsPris.has(nom)) break;
  }
  nomsPris.add(nom);
  return { nom, pays: choisirDans(rng, o.pays), formation, origine, age };
}

/**
 * Crée un prospect au niveau voulu. Son profil statistique et ses attributs partent d'un joueur actuel du même
 * poste et de niveau proche (un « modèle »), puis sont bruités et ajustés pour tomber pile sur la note visée.
 */
function creerProspect(ligue: Ligue, rng: Aleatoire, id: string, poste: Poste, general: number, potentiel: number, ident: ReturnType<typeof identite>): Joueur {
  const modeles = Object.values(ligue.joueurs)
    .filter((j) => j.poste === poste && !j.generalManuel)
    .sort((a, b) => Math.abs(a.general - general) - Math.abs(b.general - general))
    .slice(0, 6);
  const m = choisirDans(rng, modeles);
  const attributs = { ...m.attributs };
  for (const k of Object.keys(attributs) as CleAttribut[]) attributs[k] = borne(attributs[k] + rng.normale(0, 4));
  // Un jeune : plus explosif, moins costaud, moins de lecture du jeu ; le caractère est le sien.
  attributs.vitesse = borne(attributs.vitesse + 3);
  attributs.detente = borne(attributs.detente + 3);
  attributs.force = borne(attributs.force - 5);
  attributs.qi = borne(attributs.qi - 4);
  attributs.sangFroid = borne(attributs.sangFroid - 3);
  attributs.ethique = borne(rng.normale(64, 13), 30, 97);
  attributs.leadership = borne(rng.normale(50, 10), 25, 85);
  const [tMin, tMax] = TAILLE_POSTE[poste];
  const j: Joueur = {
    id,
    nom: ident.nom,
    poste,
    age: ident.age,
    taille: rng.entier(tMin, tMax),
    equipeId: AGENT_LIBRE,
    attributs,
    general,
    potentiel,
    tendances: { ...m.tendances, usage: m.tendances.usage * (0.95 + rng.suivant() * 0.1) },
    forme: 0,
    moral: 70,
    blessure: null,
    reference: { ...m.reference },
    pays: ident.pays,
    formation: ident.formation,
    experience: 0,
    genere: true,
    classe: ligue.saison,
  };
  const poids = Object.fromEntries(SUIVENT_GENERAL.map((c) => [c, 1])) as Partial<Record<CleAttribut, number>>;
  for (const c of PHYSIQUE) delete poids[c];
  ajusterVersNote(j, general, poids);
  j.general = generalCalcule(j);
  j.potentiel = Math.max(j.general, potentiel);
  // Habitudes de tir : un peu du modèle copié, surtout celles que ses notes laissent attendre.
  j.tendances = { ...j.tendances, part3: Math.min(0.75, 0.35 * j.tendances.part3 + 0.65 * part3Attendue(j.attributs.tir3, poste)) };
  return j;
}

/**
 * Nombre de candidats sérieux à la draft cette année : entre 75 et 90 pour 30 équipes (selon les années),
 * plus avec l'expansion. Seuls 2 par équipe sont draftés ; les autres finissent agents libres,
 * invités en training camp, en G League ou en Europe.
 */
export function tailleClasse(ligue: Ligue, saison = ligue.saison): number {
  const n = ligue.equipes.length;
  const base = new Aleatoire((hacher(`taille-classe${saison}`) ^ ligue.graine) >>> 0).entier(75, 90);
  return Math.max(n * 2 + 12, Math.round((base * n) / 30));
}

/** Génère la classe de draft de la saison (voir `tailleClasse`). */
export function genererClasse(ligue: Ligue, rng: Aleatoire, taille = tailleClasse(ligue)): Prospect[] {
  // Toutes les classes ne se valent pas : environ 3 sur 10 sont faibles, 5 moyennes, 2 fortes.
  const tirage = rng.suivant();
  const niveauClasse = (tirage < 0.3 ? -2.5 : tirage < 0.8 ? 0 : 2) + rng.normale(0, 0.7);
  // Un générationnel (80+ tout de suite, potentiel 93-95) : à peu près une draft sur quinze.
  const generationnel = rng.chance(0.07);
  const pepites = new Set<number>();
  const nbPepites = rng.entier(1, 3);
  while (pepites.size < nbPepites) pepites.add(rng.entier(36, 70));
  const nomsPris = new Set(Object.values(ligue.joueurs).map((j) => j.nom));
  const postes: Poste[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const liste: { j: Joueur; origine: TypeOrigine; erreur: number; erreurPot: number }[] = [];
  for (let r = 1; r <= taille; r++) {
    const ident = identite(rng, nomsPris);
    let general = interpoler(CIBLE_RANG, r) + niveauClasse + rng.normale(0, r <= 10 ? 1.8 : 2.4);
    let erreur = rng.normale(0, r <= 10 ? 2 : 3.2); // erreur des experts sur la note actuelle
    let gain = (GAIN_AGE[ident.age] ?? 3.5) + rng.normale(0, 2.6);
    if (r === 1 && generationnel) {
      general = rng.entier(80, 83);
      gain = rng.entier(93, POTENTIEL_MAX_ROOKIE) - general;
      ident.age = 19;
    }
    if (pepites.has(r)) {
      // Pépite oubliée : bien meilleure que ce que pensent les experts.
      general = rng.entier(64, 67);
      erreur = -rng.entier(5, 8);
      gain += 2;
    }
    if (r > taille - 6 && rng.chance(0.5)) general = rng.entier(52, 57); // quelques paris très lointains
    general = borne(general, 50, 85);
    let potentiel = general + Math.max(1, gain);
    // Au-delà de 86, le potentiel devient rare : 90 et plus, c'est un futur All-Star (ou un générationnel).
    if (potentiel > SEUIL_POTENTIEL_RARE && !(r === 1 && generationnel)) potentiel = SEUIL_POTENTIEL_RARE + (potentiel - SEUIL_POTENTIEL_RARE) * 0.6;
    potentiel = borne(Math.round(potentiel), general, POTENTIEL_MAX_ROOKIE);
    const poste = choisirDans(rng, postes);
    const id = `d${ligue.saison}-${String(r).padStart(2, '0')}-${slug(ident.nom)}`;
    const j = creerProspect(ligue, rng, id, poste, general, potentiel, ident);
    j.potentiel = Math.min(POTENTIEL_MAX_ROOKIE, Math.max(j.general, j.potentiel));
    liste.push({ j, origine: ident.origine, erreur, erreurPot: rng.normale(0, 4) + erreur * 0.5 });
  }
  const prospects: Prospect[] = liste.map(({ j, origine, erreur, erreurPot }) => ({
    joueur: j,
    origine,
    noteVue: borne(j.general + erreur, 45, 90),
    potVue: borne(j.potentiel + erreurPot, 50, POTENTIEL_MAX_ROOKIE),
    rangExperts: 0,
  }));
  const valeurExperts = (p: Prospect) => p.noteVue * 0.55 + p.potVue * 0.45;
  prospects.sort((a, b) => valeurExperts(b) - valeurExperts(a));
  prospects.forEach((p, i) => (p.rangExperts = i + 1));
  return prospects;
}

// ---------------------------------------------------------------------------------------------
// Agents libres au début d'une partie

/**
 * Le marché tel qu'il est en octobre : des vétérans sans contrat (en attente d'un coup de fil, d'un essai)
 * et les non draftés de la dernière draft qui n'ont pas encore signé. Ils sont inventés (le marché réel
 * change chaque semaine) et sont signables, invitables au training camp, ou partent à l'étranger.
 */
export function agentsLibresDepart(ligue: Ligue, rng: Aleatoire): Joueur[] {
  const crees: Joueur[] = [];
  const nomsPris = new Set(Object.values(ligue.joueurs).map((j) => j.nom));
  const postes: Poste[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  // 1. Les vétérans : de l'ancien titulaire en fin de carrière au joueur de fin de banc.
  const nbVeterans = Math.round(rng.entier(22, 28) * (ligue.equipes.length / 30));
  for (let k = 0; k < nbVeterans; k++) {
    const ident = identite(rng, nomsPris);
    const age = rng.entier(26, 36);
    const general = borne(k < 3 ? rng.entier(69, 72) : k < 10 ? rng.entier(64, 68) : rng.entier(57, 64), 50, 80);
    const poste = choisirDans(rng, postes);
    const j = creerProspect(ligue, rng, `fa${ligue.saison}-${String(k + 1).padStart(2, '0')}-${slug(ident.nom)}`, poste, general, general, ident);
    // Un vétéran : plus costaud et plus malin qu'un rookie, moins explosif ; il ne progressera plus.
    j.attributs.vitesse = borne(j.attributs.vitesse - 3 - Math.max(0, age - 30));
    j.attributs.detente = borne(j.attributs.detente - 3 - Math.max(0, age - 30));
    j.attributs.force = borne(j.attributs.force + 5);
    j.attributs.qi = borne(j.attributs.qi + 6);
    j.attributs.sangFroid = borne(j.attributs.sangFroid + 4);
    ajusterVersNote(j, general, Object.fromEntries(SUIVENT_GENERAL.map((c) => [c, 1])) as Partial<Record<CleAttribut, number>>);
    j.general = generalCalcule(j);
    j.age = age;
    j.experience = Math.max(1, age - rng.entier(20, 23));
    j.classe = ligue.saison - 1 - j.experience;
    j.potentiel = j.general + (age <= 27 ? rng.entier(0, 2) : 0);
    ligue.joueurs[j.id] = j;
    crees.push(j);
  }
  // 2. Les non draftés de la dernière draft encore sans contrat.
  const precedente = genererClasse({ ...ligue, saison: ligue.saison - 1 }, rng, tailleClasse(ligue, ligue.saison - 1));
  const nonDraftes = precedente.filter((p) => p.rangExperts > ligue.equipes.length * 2);
  for (const p of nonDraftes) {
    if (!rng.chance(0.6)) continue; // les autres ont déjà signé à l'étranger
    const j = p.joueur;
    j.rookie = true;
    ligue.joueurs[j.id] = j;
    crees.push(j);
  }
  return crees;
}

// ---------------------------------------------------------------------------------------------
// Déroulé de la draft

export function draftEnCours(ligue: Ligue): EtatDraft | null {
  return ligue.draft && ligue.draft.saison === ligue.saison ? ligue.draft : null;
}

/** Prépare la draft de la saison (classe de prospects) si ce n'est pas déjà fait. La saison doit être terminée. */
export function preparerDraft(ligue: Ligue): EtatDraft {
  const deja = draftEnCours(ligue);
  if (deja) return deja;
  const rng = new Aleatoire((hacher(`draft${ligue.saison}`) ^ ligue.graine) >>> 0);
  ligue.draft = {
    saison: ligue.saison,
    systeme: ligue.reglages?.loterie ?? 'nba2019',
    loterie: null,
    ordre: [],
    // La classe suivie toute la saison par les médias (big board), sinon générée maintenant.
    prospects: ligue.classeDraft?.saison === ligue.saison ? ligue.classeDraft.prospects : genererClasse(ligue, rng),
    termine: false,
  };
  return ligue.draft;
}

// ---------------------------------------------------------------------------------------------
// La classe pendant la saison : big board d'un média spécialisé

export const MEDIA_DRAFT = 'Draft Insider';
const lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const un = (x: number, a: number, b: number) => Math.round(lim(x, a, b) * 10) / 10;

export interface ClasseDraft {
  saison: number;
  prospects: Prospect[];
  /** rang au big board de la semaine précédente (flèches de tendance) */
  rangPrecedent: Record<string, number>;
  majJour: number;
  /** rangs successifs au big board, une entrée par semaine (le plus ancien d'abord) */
  historique?: Record<string, number[]>;
  /** générée (ou corrigée) avec l'équilibrage actuel des rookies */
  reequilibree?: boolean;
}

/** Ancienne échelle des notes de rookies (avant l'équilibrage) : sert à corriger les classes déjà générées. */
const ANCIENNE_CIBLE: [number, number][] = [
  [1, 80],
  [2, 79],
  [3, 78],
  [5, 76],
  [10, 73],
  [14, 71],
  [20, 68],
  [30, 65],
  [45, 62],
  [60, 60],
  [80, 56],
];

/**
 * Ramène une classe générée avec l'ancien équilibrage (rookies trop forts, potentiels jusqu'à 97+) à la nouvelle
 * échelle, en gardant les mêmes joueurs et leur ordre : la note baisse de l'écart entre les deux échelles à son
 * rang, le potentiel garde la même marge de progression puis suit les mêmes plafonds que les nouvelles classes.
 */
export function reequilibrerProspects(prospects: Prospect[]): void {
  const parNote = [...prospects].sort((a, b) => b.joueur.general - a.joueur.general);
  const poids = Object.fromEntries(SUIVENT_GENERAL.map((c) => [c, 1])) as Partial<Record<CleAttribut, number>>;
  for (const c of PHYSIQUE) delete poids[c];
  parNote.forEach((p, i) => {
    const j = p.joueur;
    const avant = j.general;
    const potAvant = j.potentiel;
    const ecart = Math.max(0, interpoler(ANCIENNE_CIBLE, i + 1) - interpoler(CIBLE_RANG, i + 1));
    const cible = Math.max(50, Math.round(avant - ecart));
    if (cible !== avant && !j.generalManuel) {
      ajusterVersNote(j, cible, poids);
      j.general = generalCalcule(j);
    } else j.general = cible;
    let pot = j.general + Math.max(1, potAvant - avant);
    if (pot > SEUIL_POTENTIEL_RARE) pot = SEUIL_POTENTIEL_RARE + (pot - SEUIL_POTENTIEL_RARE) * 0.6;
    j.potentiel = Math.min(POTENTIEL_MAX_ROOKIE, Math.max(j.general, Math.round(pot)));
    p.noteVue = lim(p.noteVue - (avant - j.general), 45, 90);
    p.potVue = lim(p.potVue - (potAvant - j.potentiel), 50, POTENTIEL_MAX_ROOKIE);
  });
}

/** Corrige une fois les classes de draft encore à venir d'une ancienne sauvegarde. */
export function reequilibrerClassesEnCours(ligue: Ligue): void {
  const c = ligue.classeDraft;
  if (!c || c.reequilibree) return;
  const draft = ligue.draft?.saison === c.saison ? ligue.draft : null;
  const commencee = !!draft && (draft.termine || draft.ordre.some((o) => o.joueurId));
  if (!commencee) {
    reequilibrerProspects(c.prospects);
    // Après un rechargement, la draft préparée garde sa propre copie de la classe : on la recale sur la classe corrigée.
    if (draft && draft.prospects !== c.prospects) draft.prospects = c.prospects;
  }
  c.reequilibree = true;
}

/** La classe de la prochaine draft, visible dès le début de la saison (potentiels cachés : ce sont des estimations). */
export function classeDraft(ligue: Ligue): ClasseDraft {
  if (ligue.classeDraft?.saison !== ligue.saison) {
    const rng = new Aleatoire((hacher(`draft${ligue.saison}`) ^ ligue.graine) >>> 0);
    const prospects = genererClasse(ligue, rng);
    const historique = Object.fromEntries(prospects.map((p) => [p.joueur.id, [p.rangExperts]]));
    ligue.classeDraft = { saison: ligue.saison, prospects, rangPrecedent: {}, majJour: ligue.jour, historique, reequilibree: true };
  }
  return ligue.classeDraft;
}

/** Classe révélée en entier (fin de la saison régulière) ou seulement la liste élargie. */
export function classeRevelee(ligue: Ligue): boolean {
  return ligue.phase !== 'saison';
}

/**
 * Chaque semaine, le média revoit son classement : ses estimations se rapprochent peu à peu de la vérité
 * (les matchs des prospects parlent), avec du bruit (coups de cœur, mauvaises soirées).
 */
export function majBigBoard(ligue: Ligue): boolean {
  if (ligue.phase !== 'saison' || ligue.jour % 7 !== 0) return false;
  const c = classeDraft(ligue);
  if (c.majJour === ligue.jour) return false;
  const rng = new Aleatoire((hacher(`board-${ligue.saison}-${ligue.jour}`) ^ ligue.graine) >>> 0);
  c.rangPrecedent = Object.fromEntries(c.prospects.map((p) => [p.joueur.id, p.rangExperts]));
  for (const p of c.prospects) {
    p.noteVue = lim(p.noteVue + (p.joueur.general - p.noteVue) * 0.05 + rng.normale(0, 0.45), 45, 90);
    p.potVue = lim(p.potVue + (p.joueur.potentiel - p.potVue) * 0.035 + rng.normale(0, 0.7), 50, POTENTIEL_MAX_ROOKIE);
  }
  const valeur = (p: Prospect) => p.noteVue * 0.55 + p.potVue * 0.45;
  // La liste elle-même suit le dernier classement (la draft l'affiche dans cet ordre).
  c.prospects.sort((a, b) => valeur(b) - valeur(a)).forEach((p, i) => (p.rangExperts = i + 1));
  c.majJour = ligue.jour;
  const h = (c.historique ??= {});
  for (const p of c.prospects) (h[p.joueur.id] ??= []).push(p.rangExperts);
  return true;
}

/** Stats de la saison d'un prospect (college, Europe, lycée), selon son niveau réel et la date. */
export function statsProspect(ligue: Ligue, p: Prospect): { mj: number; pts: number; reb: number; ast: number; pct: number } {
  const avance = ligue.phase === 'saison' ? Math.min(1, ligue.jour / Math.max(1, dernierJourSaison(ligue) * 0.75)) : 1;
  const mj = Math.round((p.origine === 'international' ? 30 : 34) * avance);
  const g = p.joueur.general;
  const b = (sel: string) => bruitStable(p.joueur.id, sel);
  const grand = p.joueur.poste === 'C' || p.joueur.poste === 'PF';
  const niveauLigue = p.origine === 'international' ? 0.75 : p.origine === 'prepa' ? 1.25 : 1;
  return {
    mj,
    pts: un((8 + (g - 58) * 0.9 + b('pts') * 3.5) * niveauLigue, 2, 32),
    reb: un((grand ? 7 : 3.5) + (g - 60) * 0.12 + b('reb') * 1.5, 1, 14),
    ast: un((p.joueur.poste === 'PG' ? 5 : 1.8) + (g - 60) * 0.08 + b('ast') * 1.2, 0.3, 10),
    pct: lim(0.46 + b('pct') * 0.05 + (grand ? 0.06 : 0), 0.36, 0.64),
  };
}

export function tirerLoterie(ligue: Ligue, systeme?: SystemeLoterie, imposes?: (string | undefined)[]): EtatDraft {
  const d = preparerDraft(ligue);
  if (d.loterie) return d;
  if (systeme) d.systeme = systeme;
  // Vrai tirage au moment de la loterie : recharger une sauvegarde d'avant la loterie donne un nouveau tirage.
  const rng = new Aleatoire((Math.random() * 2 ** 32) >>> 0);
  const { loterie, ordre } = ordreDraft(ligue, d.systeme, rng, imposes);
  d.loterie = loterie;
  d.ordre = ordre;
  return d;
}

export function choixCourant(d: EtatDraft): ChoixDraft | undefined {
  return d.ordre.find((c) => !c.joueurId);
}

export function prospectsDisponibles(d: EtatDraft): Prospect[] {
  const pris = new Set(d.ordre.map((c) => c.joueurId).filter(Boolean));
  // Toujours dans l'ordre du dernier big board (rang 1, 2, 3…), même pour les anciennes sauvegardes.
  return d.prospects.filter((p) => !pris.has(p.joueur.id)).sort((a, b) => a.rangExperts - b.rangExperts);
}

/** Salaire de l'échelle rookie (1er tour) en part du cap, selon le rang du choix. */
const ECHELLE_ROOKIE: [number, number][] = [
  [1, 0.087],
  [2, 0.078],
  [3, 0.07],
  [5, 0.057],
  [10, 0.04],
  [14, 0.032],
  [20, 0.023],
  [30, 0.0175],
];

export function salaireRookie(numero: number, saison: number): number {
  return Math.round((seuilsCap(saison + 1).cap * interpoler(ECHELLE_ROOKIE, numero)) / 10_000) * 10_000;
}

/** Sélectionne un prospect avec le choix en cours. */
export function drafter(ligue: Ligue, prospectId: string): Joueur {
  const d = draftEnCours(ligue);
  if (!d || !d.loterie) throw new Error("La loterie n'a pas encore eu lieu.");
  const c = choixCourant(d);
  if (!c) throw new Error('La draft est terminée.');
  const p = prospectsDisponibles(d).find((x) => x.joueur.id === prospectId);
  if (!p) throw new Error('Ce prospect n’est plus disponible.');
  c.joueurId = prospectId;
  const j = structuredClone(p.joueur);
  j.equipeId = c.equipeId;
  j.rookie = true;
  j.draft = { annee: ligue.saison, choix: c.numero };
  const s = seuilsCap(ligue.saison + 1);
  j.contrat =
    c.tour === 1
      ? { salaire: salaireRookie(c.numero, ligue.saison), annees: 4, type: 'rookie', option: 'equipe' }
      : (c.numero <= 45 && j.general >= 62) || Object.values(ligue.joueurs).filter((x) => x.equipeId === c.equipeId && x.contrat?.type === 'twoWay').length >= 3
        ? { salaire: s.minimum, annees: 2, type: 'rookie' }
        : { salaire: s.twoWay, annees: 2, type: 'twoWay' };
  ligue.joueurs[j.id] = j;
  const nomEquipe = ligue.equipes.find((e) => e.id === c.equipeId)?.nom ?? c.equipeId;
  ligue.transactions.push({
    saison: ligue.saison,
    type: 'draft',
    joueurId: j.id,
    nom: j.nom,
    equipeId: c.equipeId,
    salaire: j.contrat.salaire,
    annees: j.contrat.annees,
    texte: `Les ${nomEquipe} draftent ${j.nom} (${c.numero}${c.numero === 1 ? 'er' : 'e'} choix).`,
  });
  if (!choixCourant(d)) terminerDraft(ligue);
  return j;
}

/**
 * Le choix de l'IA : chaque équipe voit les prospects à travers ses recruteurs (petite erreur propre à l'équipe),
 * pèse le talent immédiat contre le potentiel selon sa vision (une équipe faible reconstruit, une équipe forte
 * veut de l'aide tout de suite) et ajoute un bonus au poste où elle manque le plus.
 */
export function choixIA(ligue: Ligue, equipeId: string): Prospect {
  const d = draftEnCours(ligue)!;
  const dispo = prospectsDisponibles(d);
  const effectif = Object.values(ligue.joueurs).filter((j) => j.equipeId === equipeId);
  const forces = ligue.equipes
    .map((e) => ({
      id: e.id,
      r: noteEquipe(
        Object.values(ligue.joueurs)
          .filter((j) => j.equipeId === e.id)
          .map((j) => j.general),
      ),
    }))
    .sort((a, b) => b.r - a.r);
  const rangForce = forces.findIndex((f) => f.id === equipeId);
  const poidsPotentiel = rangForce < 10 ? 0.32 : rangForce < 20 ? 0.45 : 0.58;
  const meilleurAuPoste = (p: Poste) => Math.max(0, ...effectif.filter((j) => j.poste === p).map((j) => j.general));
  const postes: Poste[] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const faible = [...postes].sort((a, b) => meilleurAuPoste(a) - meilleurAuPoste(b))[0];
  const rng = new Aleatoire((hacher(`${equipeId}${ligue.saison}${dispo.length}`) ^ ligue.graine) >>> 0);
  // Chaque front office a sa philosophie (meilleur talent disponible, besoins, ou entre les deux) ;
  // plus le choix est haut, plus le talent pèse, sans que ce soit une règle absolue.
  const philo = bruitStable(equipeId, 'philosophie-draft'); // -1 : talent pur … +1 : besoins
  const rangChoix = choixCourant(d)?.numero ?? 30;
  const poidsBesoin = Math.max(0.2, (rangChoix <= 5 ? 0.45 : rangChoix <= 14 ? 0.85 : 1.2) * (1 + philo * 0.5));
  const jeunesAuPoste = (p: Poste) => effectif.filter((j) => j.poste === p && j.age <= 24 && j.potentiel >= 75).length;
  let meilleur = dispo[0];
  let score = -Infinity;
  for (const p of dispo) {
    const vu = p.noteVue + bruitStable(equipeId + p.joueur.id, 'recrue') * 2.5;
    const pot = p.potVue + bruitStable(equipeId + p.joueur.id, 'pot') * 3.5;
    let s = vu * (1 - poidsPotentiel) + pot * poidsPotentiel;
    let besoin = 0;
    if (p.joueur.poste === faible) besoin += 1.5 + Math.max(0, 74 - meilleurAuPoste(faible)) * 0.1;
    if (p.joueur.poste === 'PG' && meilleurAuPoste('PG') < 76) besoin += 1.5; // pas de vrai meneur : priorité
    besoin -= jeunesAuPoste(p.joueur.poste) * 0.8; // déjà un jeune à fort potentiel à ce poste : moins de fit
    s += besoin * poidsBesoin;
    s += rng.normale(0, 0.6);
    if (s > score) {
      score = s;
      meilleur = p;
    }
  }
  return meilleur;
}

/** Un seul choix, fait par l'IA pour l'équipe qui a la main. */
export function choixSuivant(ligue: Ligue): void {
  const d = tirerLoterie(ligue);
  const c = choixCourant(d);
  if (c) drafter(ligue, choixIA(ligue, c.equipeId).joueur.id);
}

/** Fait choisir l'IA jusqu'au tour de ton équipe (si `arretMonChoix`) ou jusqu'à la fin. */
export function avancerDraft(ligue: Ligue, arretMonChoix = true): void {
  const d = tirerLoterie(ligue);
  for (let c = choixCourant(d); c; c = choixCourant(d)) {
    if (arretMonChoix && c.equipeId === ligue.equipeJoueur) return;
    drafter(ligue, choixIA(ligue, c.equipeId).joueur.id);
  }
}

/**
 * Fin de draft : les non draftés. Environ deux sur trois restent agents libres (on peut leur faire une offre
 * ou les inviter au training camp) ; les autres partent en Europe ou ailleurs, et certains reviendront plus tard.
 */
export function terminerDraft(ligue: Ligue): void {
  const d = draftEnCours(ligue);
  if (!d || d.termine) return;
  const rng = new Aleatoire((hacher(`non-draftes${ligue.saison}`) ^ ligue.graine) >>> 0);
  const restants = prospectsDisponibles(d).sort((a, b) => b.joueur.general + b.joueur.potentiel - a.joueur.general - a.joueur.potentiel);
  let partis = 0;
  restants.forEach((p, i) => {
    const j = structuredClone(p.joueur);
    j.equipeId = AGENT_LIBRE;
    j.rookie = true;
    delete j.contrat;
    // Les mieux classés tentent leur chance en NBA ; plus on descend, plus ils partent jouer à l'étranger.
    const resteNBA = i < 10 || rng.chance(i < 20 ? 0.75 : 0.45);
    if (resteNBA) ligue.joueurs[j.id] = j;
    else {
      envoyerEtranger(ligue, j, rng, p.origine === 'international' ? j.formation : undefined);
      partis++;
    }
  });
  d.nonDraftes = { restes: restants.length - partis, partis };
  // Archive de la draft (pour revoir chaque classe des années plus tard).
  ligue.historiqueDrafts ??= [];
  ligue.historiqueDrafts = ligue.historiqueDrafts.filter((h) => h.saison !== ligue.saison);
  ligue.historiqueDrafts.push({
    saison: ligue.saison,
    choix: d.ordre
      .filter((c) => c.joueurId)
      .map((c) => {
        const p = d.prospects.find((x) => x.joueur.id === c.joueurId)!;
        return {
          numero: c.numero,
          tour: c.tour,
          equipeId: c.equipeId,
          joueurId: c.joueurId!,
          nom: p.joueur.nom,
          poste: p.joueur.poste,
          age: p.joueur.age,
          note: p.joueur.general,
          rangExperts: p.rangExperts,
          formation: p.joueur.formation,
        };
      }),
  });
  d.termine = true;
}

/** Joue toute la draft automatiquement (loterie comprise), ton choix compris. */
export function draftAutomatique(ligue: Ligue): void {
  preparerDraft(ligue);
  avancerDraft(ligue, false);
  terminerDraft(ligue);
}

/**
 * Ce que voient TES recruteurs d'un prospect : le consensus des experts, rapproché de la vérité
 * selon ton sens de la détection (et une fourchette plus serrée).
 */
export function vueRecruteurs(p: Prospect, detection: number): { note: number; pot: number; largeurNote: number; largeurPot: number } {
  const k = Math.max(0, Math.min(0.6, (detection - 40) / 100));
  const precision = Math.max(0.45, 1.3 - detection / 100);
  return {
    note: p.noteVue + (p.joueur.general - p.noteVue) * k,
    pot: p.potVue + (p.joueur.potentiel - p.potVue) * k,
    largeurNote: Math.max(2, Math.round((p.rangExperts <= 10 ? 3 : 5) * precision)),
    largeurPot: Math.max(3, Math.round((p.rangExperts <= 10 ? 6 : 9) * precision)),
  };
}

const cacheComparaisons = new Map<string, string>();

/**
 * Comparaison des recruteurs (« il rappelle… ») : le joueur NBA confirmé du même poste dont le profil
 * (forces et faiblesses, pas le niveau) ressemble le plus à celui du prospect.
 */
export function comparaisonProspect(ligue: Ligue, p: Prospect): string {
  const cle = `${ligue.id}-${p.joueur.id}`;
  const deja = cacheComparaisons.get(cle);
  if (deja) return deja;
  const profil = (j: Joueur) => {
    const v = Object.values(j.attributs) as number[];
    const m = v.reduce((s, x) => s + x, 0) / v.length;
    return v.map((x) => x - m);
  };
  const cible = profil(p.joueur);
  let meilleur: { nom: string; d: number } | null = null;
  for (const j of Object.values(ligue.joueurs)) {
    if (j.poste !== p.joueur.poste || j.age < 24 || j.general < 72 || j.equipeId === 'FA' || j.rookie) continue;
    const pr = profil(j);
    const d = pr.reduce((s, x, i) => s + (x - cible[i]) ** 2, 0) + Math.abs(j.taille - p.joueur.taille) * 4;
    if (!meilleur || d < meilleur.d) meilleur = { nom: j.nom, d };
  }
  const res = meilleur?.nom ?? '—';
  cacheComparaisons.set(cle, res);
  return res;
}
