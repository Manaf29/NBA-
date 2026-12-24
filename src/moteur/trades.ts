// Trades : une seule logique de valeur, la même pour toi et pour l'IA (cahier des charges, section 9).
// La valeur d'un joueur ou d'un choix de draft dépend de son niveau, de son âge, de son potentiel, de son
// contrat… et du projet de l'équipe qui le reçoit (une équipe qui reconstruit préfère la jeunesse et les choix).

import { attribuerNumeros } from './maillots';
import { EFFECTIF_MAX, masseCoupes, masseSalariale, seuilsCap, valeurMarche } from './contrats';
import { noteEquipe } from './notes';
import { awardsPublies } from './awards';
import { attributCoach } from './coach';
import { ajusterEffectifs } from './intersaison';
import { Aleatoire, hacher } from './rng';
import { dernierJourSaison, type Ligue } from './saison';
import type { Joueur } from './types';

export type StatutEquipe = 'contender' | 'playoffs' | 'milieu' | 'reconstruction';

export const LIBELLE_STATUT: Record<StatutEquipe, string> = {
  contender: 'Prétendant au titre',
  playoffs: 'Équipe de playoffs',
  milieu: 'Milieu de tableau',
  reconstruction: 'En reconstruction',
};

/** Choix de draft échangeable (les 4 prochaines drafts, 2 tours). */
export interface ChoixFutur {
  saison: number;
  tour: 1 | 2;
  /** équipe dont le bilan détermine la position du choix */
  origine: string;
  proprietaire: string;
}

export interface OffreTrade {
  equipeA: string;
  equipeB: string;
  /** joueurs et choix envoyés par A */
  joueursA: string[];
  choixA: ChoixFutur[];
  joueursB: string[];
  choixB: ChoixFutur[];
}

/** Dernier jour des échanges en saison (environ le 5 février). */
/** Trade deadline : vers 63 % de la saison régulière (jour 108 sur 170 en format NBA). */
export function jourDeadline(ligue: Ligue): number {
  return Math.round(dernierJourSaison(ligue) * (ligue.reglages?.deadline ?? 0.635));
}

export function tradesOuverts(ligue: Ligue): boolean {
  if (ligue.phase === 'saison') return ligue.jour <= jourDeadline(ligue);
  return ligue.phase === 'terminee' || ligue.phase === 'intersaison';
}

/** Les effectifs ne sont pas encore validés : on peut dépasser 16 contrats jusqu'au coup d'envoi de la saison. */
export function avantCoupEnvoi(ligue: Ligue): boolean {
  return ligue.phase !== 'saison' || ligue.preparation?.saison === ligue.saison;
}

/** Nombre de contrats (hors two-way) d'un club après l'échange. */
export function contratsApres(ligue: Ligue, o: OffreTrade, equipe: string): number {
  const compte = (ids: string[]) => standard(ids.map((id) => ligue.joueurs[id]).filter(Boolean)).length;
  const [donne, recoit] = equipe === o.equipeA ? [o.joueursA, o.joueursB] : [o.joueursB, o.joueursA];
  return standard(effectif(ligue, equipe)).length - compte(donne) + compte(recoit);
}

const effectif = (ligue: Ligue, id: string) => Object.values(ligue.joueurs).filter((j) => j.equipeId === id);
const standard = (l: Joueur[]) => l.filter((j) => j.contrat?.type !== 'twoWay');

// ---------------------------------------------------------------------------------------------
// Statut d'équipe et franchise player

export function forcesEquipes(ligue: Ligue): { id: string; r: number }[] {
  // Un effectif incomplet (franchise d'expansion en pleine draft) : les places vides valent un joueur de remplacement.
  const complet = (g: number[]) => (g.length >= 13 ? g : [...g, ...Array<number>(13 - g.length).fill(45)]);
  return ligue.equipes.map((e) => ({ id: e.id, r: noteEquipe(complet(effectif(ligue, e.id).map((j) => j.general))) })).sort((a, b) => b.r - a.r);
}

export function statutEquipe(ligue: Ligue, id: string, forces = forcesEquipes(ligue)): StatutEquipe {
  const rang = forces.findIndex((f) => f.id === id);
  const eff = effectif(ligue, id);
  const top = [...eff].sort((a, b) => b.general - a.general).slice(0, 5);
  const ageTop = top.reduce((s, j) => s + j.age, 0) / Math.max(1, top.length);
  if (rang < 6) return 'contender';
  if (rang < 16) return ageTop >= 31 && rang >= 12 ? 'milieu' : 'playoffs';
  if (rang < 22) return ageTop >= 30 ? 'reconstruction' : 'milieu';
  return 'reconstruction';
}

/** Le joueur autour duquel l'équipe se construit (rarement transféré). */
export function franchisePlayer(ligue: Ligue, id: string): Joueur | null {
  const reg = ligue.franchise?.[id];
  if (reg !== undefined) {
    const j = reg.joueurId ? ligue.joueurs[reg.joueurId] : undefined;
    return j && j.equipeId === id ? j : null;
  }
  // Ton club : pas de franchise player tant que tu n'en as pas désigné un.
  if (id === ligue.equipeJoueur) return null;
  return choixFranchiseIA(ligue, id);
}

/**
 * Le joueur sur qui un club de l'IA construit : une vraie star (84+, 32 ans au plus) ou un jeune au très gros potentiel.
 * Beaucoup d'équipes moyennes n'en ont pas.
 */
export function choixFranchiseIA(ligue: Ligue, id: string): Joueur | null {
  const eligibles = effectif(ligue, id).filter((j) => (j.general >= 84 && j.age <= 32) || (j.age <= 23 && j.potentiel >= 88 && j.general >= 72));
  const score = (j: Joueur) => j.general + (j.age <= 24 ? (j.potentiel - j.general) * 0.45 : 0) - Math.max(0, j.age - 29) * 1.2;
  return eligibles.sort((a, b) => score(b) - score(a))[0] ?? null;
}

/** Début de saison : chaque club de l'IA revoit sur qui il construit (il garde son joueur s'il le mérite encore). */
export function revoirFranchisePlayers(ligue: Ligue): { equipeId: string; joueur: Joueur }[] {
  const reg = (ligue.franchise ??= {});
  const nouveaux: { equipeId: string; joueur: Joueur }[] = [];
  for (const e of ligue.equipes) {
    if (e.id === ligue.equipeJoueur) {
      const r = reg[e.id];
      if (r?.joueurId && ligue.joueurs[r.joueurId]?.equipeId !== e.id) reg[e.id] = { joueurId: null, depuis: ligue.saison };
      continue;
    }
    const actuel = reg[e.id]?.joueurId ? ligue.joueurs[reg[e.id].joueurId!] : undefined;
    const garde = actuel && actuel.equipeId === e.id && actuel.general >= 80 && actuel.age <= 33;
    const choix = choixFranchiseIA(ligue, e.id);
    let retenu: Joueur | null = garde ? actuel! : choix;
    if (garde && choix && choix.id !== actuel!.id && choix.general >= actuel!.general + 4) retenu = choix;
    if ((retenu?.id ?? null) !== (reg[e.id]?.joueurId ?? null)) {
      reg[e.id] = { joueurId: retenu?.id ?? null, depuis: ligue.saison };
      if (retenu) nouveaux.push({ equipeId: e.id, joueur: retenu });
    } else reg[e.id] ??= { joueurId: null, depuis: ligue.saison };
  }
  return nouveaux;
}

/** Tu désignes ton franchise player (ou aucun). Le nouveau élu est ravi ; l'ancien, moins. */
export function designerFranchise(ligue: Ligue, joueurId: string | null): void {
  const reg = (ligue.franchise ??= {});
  const moi = ligue.equipeJoueur;
  const ancien = reg[moi]?.joueurId ? ligue.joueurs[reg[moi].joueurId!] : undefined;
  if (ancien && ancien.id !== joueurId && ancien.equipeId === moi) ancien.moral = Math.max(0, ancien.moral - 8);
  const j = joueurId ? ligue.joueurs[joueurId] : undefined;
  if (j && j.id !== ancien?.id) j.moral = Math.min(100, j.moral + 8);
  reg[moi] = { joueurId: j?.id ?? null, depuis: ligue.saison };
}

// ---------------------------------------------------------------------------------------------
// Valeur (une seule fonction pour tout le monde)

const POIDS_PRESENT: Record<StatutEquipe, number> = { contender: 0.85, playoffs: 0.7, milieu: 0.55, reconstruction: 0.35 };

/** Niveau attendu dans 2-3 ans. */
function niveauFutur(j: Pick<Joueur, 'general' | 'potentiel' | 'age'>): number {
  if (j.age <= 24) return Math.min(j.potentiel, j.general + (j.potentiel - j.general) * 0.7);
  if (j.age <= 29) return j.general;
  if (j.age <= 32) return j.general - 2.5;
  return j.general - 6;
}

/** Échelle de valeur : un 88 vaut beaucoup plus que deux 78 (les stars sont rares). */
function valeurNiveau(n: number): number {
  return Math.exp((n - 70) / 6.5);
}

const cachePrestige = new WeakMap<Ligue, { cle: string; n: Map<string, number> }>();

/**
 * Prestige récent (saison en cours et les deux d'avant) : MVP, MVP des Finales ou des finales de conférence,
 * All-NBA, All-Star. De 0 à 0,45, avec la même règle pour tous les joueurs et tous les clubs.
 */
export function prestige(ligue: Ligue, joueurId: string): number {
  const awards = awardsPublies(ligue);
  const cle = `${ligue.saison}-${ligue.palmares.length}-${awards.length}-${ligue.allStar?.length ?? 0}`;
  let c = cachePrestige.get(ligue);
  if (c?.cle !== cle) {
    const n = new Map<string, number>();
    const plus = (id: string | undefined, v: number) => id && n.set(id, Math.min(0.45, (n.get(id) ?? 0) + v));
    const recent = (saison: number) => saison >= ligue.saison - 2;
    for (const p of ligue.palmares.filter((x) => recent(x.saison))) {
      plus(p.mvpFinales, 0.25);
      for (const id of Object.values(p.mvpConference ?? {})) plus(id, 0.2);
    }
    for (const a of awards.filter((x) => recent(x.saison))) {
      if (a.type === 'mvp') plus(a.votes[0]?.id, 0.25);
      if (a.type === 'allNba') for (const e of a.equipes ?? []) for (const id of e.ids) plus(id, 0.1);
    }
    for (const a of (ligue.allStar ?? []).filter((x) => recent(x.saison)))
      for (const s of Object.values(a.selections)) for (const id of new Set([...s.titulaires, ...s.remplacants, ...s.remplacesBlesses])) plus(id, 0.1);
    c = { cle, n };
    cachePrestige.set(ligue, c);
  }
  return c.n.get(joueurId) ?? 0;
}

/** Un club peut suivre un joueur de près : il lui donne alors plus de valeur que les autres. */
function interetClub(ligue: Ligue, equipeId: string, joueurId: string): number {
  return ligue.interets?.find((i) => i.equipeId === equipeId && i.joueurId === joueurId)?.facteur ?? 1;
}

export function valeurJoueur(ligue: Ligue, j: Joueur, statut: StatutEquipe): number {
  const w = POIDS_PRESENT[statut];
  // Un joueur récompensé récemment garde sa cote : il décline moins vite aux yeux des clubs, et vaut plus.
  const p = j.general >= 76 ? prestige(ligue, j.id) : 0;
  const futur = niveauFutur(j);
  const niveau = w * j.general + (1 - w) * (futur < j.general ? futur + (j.general - futur) * p : futur);
  let v = valeurNiveau(niveau) * (1 + p);
  if (j.contrat?.type === 'twoWay') v *= 0.5;
  // Contrat : un joueur payé moins que sa valeur est un atout, un contrat trop cher pèse.
  const c = j.contrat;
  if (c) {
    const s = seuilsCap(ligue.saison);
    const ecart = (valeurMarche(j, ligue.saison) - c.salaire) / s.cap;
    v += ecart * Math.min(3, c.annees) * (statut === 'reconstruction' ? 9 : statut === 'contender' ? 4 : 6);
  }
  if (statut === 'reconstruction' && j.age >= 30) v *= 0.6 + p * 0.6;
  if (statut === 'contender' && j.age <= 22 && j.general < 72) v *= 0.85;
  if (j.blessure && j.blessure.joursRestants > 30) v *= 0.8;
  // Toute la ligue sait qu'il veut partir : son équipe a moins de poids pour négocier.
  // Tout le monde sait qu'il veut partir : son club a un peu moins de poids dans la négociation (léger).
  if (j.demandeTransfert) v *= 0.95;
  return Math.round(v * 100) / 100;
}

/** Position probable d'un choix (1 = premier choix), d'après la force actuelle de l'équipe d'origine. */
export function positionProbable(ligue: Ligue, c: ChoixFutur, forces = forcesEquipes(ligue)): number {
  const rang = forces.findIndex((f) => f.id === c.origine); // 0 = la plus forte
  const parForce = 30 - rang; // la plus faible → 1
  const distance = c.saison - ligue.saison; // plus c'est loin, plus c'est incertain
  const p = parForce + (15.5 - parForce) * Math.min(0.75, distance * 0.3);
  return Math.round(p + (c.tour === 2 ? 30 : 0));
}

const NIVEAU_CHOIX: [number, number][] = [
  [1, 80],
  [3, 78],
  [5, 76],
  [10, 73],
  [14, 71],
  [20, 68],
  [30, 65],
  [45, 62],
  [60, 60],
];

function interp(appuis: [number, number][], x: number): number {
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

export function valeurChoix(ligue: Ligue, c: ChoixFutur, statut: StatutEquipe, forces = forcesEquipes(ligue)): number {
  const pos = positionProbable(ligue, c, forces);
  const general = interp(NIVEAU_CHOIX, pos);
  const prospect = { general, potentiel: general + 11, age: 20 };
  const w = POIDS_PRESENT[statut];
  // Un choix ne joue pas tout de suite : il compte surtout pour l'avenir.
  const niveau = w * (general - 4) + (1 - w) * niveauFutur(prospect);
  const incertitude = c.saison === ligue.saison ? 0.85 : 0.72;
  return Math.round(valeurNiveau(niveau) * incertitude * 100) / 100;
}

export function libelleChoix(ligue: Ligue, c: ChoixFutur): string {
  const nom = ligue.equipes.find((e) => e.id === c.origine)?.nom ?? c.origine;
  return `Choix de ${c.tour === 1 ? '1er' : '2e'} tour ${c.saison}${c.origine !== c.proprietaire ? ` (via ${nom})` : ''}`;
}

// ---------------------------------------------------------------------------------------------
// Évaluation d'un échange

export interface Bilan {
  /** valeur reçue et donnée, du point de vue de l'équipe B (celle qui doit accepter) */
  recuB: number;
  donneB: number;
  recuA: number;
  donneA: number;
  /** problème bloquant (salaires, effectif…) */
  probleme: string | null;
}

/** Règle des salaires (simplifiée) : au-dessus du cap, on reçoit au plus 125 % de ce qu'on envoie (100 % au-dessus du 1er apron). */
function salairesOk(ligue: Ligue, equipe: string, sortants: Joueur[], entrants: Joueur[]): string | null {
  const s = seuilsCap(ligue.saison);
  const masse = masseSalariale(standard(effectif(ligue, equipe))) + masseCoupes(ligue, equipe);
  const sort = masseSalariale(sortants);
  const entr = masseSalariale(entrants);
  const apres = masse - sort + entr;
  if (apres <= s.cap || entr <= sort) return null;
  const limite = masse >= s.apron1 ? sort : sort * 1.25 + 250_000;
  if (entr > limite) {
    const nom = ligue.equipes.find((e) => e.id === equipe)?.nom ?? equipe;
    return `Salaires non équilibrés : les ${nom} sont au-dessus du cap et ne peuvent recevoir que ${(limite / 1e6).toFixed(1).replace('.', ',')} M$ (ils en recevraient ${(entr / 1e6).toFixed(1).replace('.', ',')}).`;
  }
  return null;
}

export function evaluerTrade(ligue: Ligue, o: OffreTrade): Bilan {
  const forces = forcesEquipes(ligue);
  const statA = statutEquipe(ligue, o.equipeA, forces);
  const statB = statutEquipe(ligue, o.equipeB, forces);
  const jA = o.joueursA.map((id) => ligue.joueurs[id]).filter(Boolean);
  const jB = o.joueursB.map((id) => ligue.joueurs[id]).filter(Boolean);
  const fpA = franchisePlayer(ligue, o.equipeA);
  const fpB = franchisePlayer(ligue, o.equipeB);
  const val = (j: Joueur, statut: StatutEquipe) => valeurJoueur(ligue, j, statut);
  const somme = (js: Joueur[], cs: ChoixFutur[], statut: StatutEquipe, fp: Joueur | null, recoit: string | null) =>
    js.reduce((t, j) => t + val(j, statut) * (recoit ? interetClub(ligue, recoit, j.id) : fp?.id === j.id ? 1.6 : 1), 0) +
    cs.reduce((t, c) => t + valeurChoix(ligue, c, statut, forces), 0);
  const bilan: Bilan = {
    recuB: somme(jA, o.choixA, statB, null, o.equipeB),
    donneB: somme(jB, o.choixB, statB, fpB, null),
    recuA: somme(jB, o.choixB, statA, null, o.equipeA),
    donneA: somme(jA, o.choixA, statA, fpA, null),
    probleme: null,
  };
  if (!jA.length && !jB.length && !o.choixA.length && !o.choixB.length) bilan.probleme = 'Échange vide.';
  else if (!tradesOuverts(ligue)) bilan.probleme = `La trade deadline est passée : les échanges reprendront après la saison.`;
  else {
    const tailleA = contratsApres(ligue, o, o.equipeA);
    const tailleB = contratsApres(ligue, o, o.equipeB);
    // Trop de joueurs n'annule jamais un échange : les effectifs sont validés au coup d'envoi (voir executerTrade ensuite).
    if (tailleA < 12 || tailleB < 12) bilan.probleme = 'Un effectif passerait sous 12 joueurs.';
    else bilan.probleme = salairesOk(ligue, o.equipeA, jA, jB) ?? salairesOk(ligue, o.equipeB, jB, jA);
  }
  return bilan;
}

export type Difficulte = 'facile' | 'normal' | 'difficile';
export const LIBELLE_DIFFICULTE: Record<Difficulte, string> = {
  facile: 'Facile (les GM sont plus conciliants)',
  normal: 'Normale',
  difficile: 'Difficile (les GM exigent plus de toi)',
};
const EXIGENCE_DIFFICULTE: Record<Difficulte, number> = { facile: -0.05, normal: 0, difficile: 0.08 };

/** L'équipe B accepte-t-elle ? Elle veut gagner l'échange (de son point de vue). */
export function reponseIA(ligue: Ligue, o: OffreTrade, exigenceFixe?: number): { accepte: boolean; raison: string } {
  const b = evaluerTrade(ligue, o);
  if (b.probleme) return { accepte: false, raison: b.probleme };
  const fp = franchisePlayer(ligue, o.equipeB);
  if (fp && o.joueursB.includes(fp.id) && b.recuB < b.donneB * 1.25)
    return { accepte: false, raison: `${fp.nom} est leur joueur franchise : il faudrait une offre énorme pour qu'ils le lâchent.` };
  const ratio = b.recuB / Math.max(0.01, b.donneB);
  // Un bon négociateur obtient un peu plus des autres GM.
  // Difficulté (paramètres) : ce que les GM de l'IA exigent de toi en plus. La valeur des joueurs ne change pas.
  const difficulte = o.equipeA === ligue.equipeJoueur ? (EXIGENCE_DIFFICULTE[ligue.reglages?.difficulte ?? 'normal'] ?? 0) : 0;
  const exigence = exigenceFixe ?? 1.08 + difficulte - (attributCoach(ligue, o.equipeA, 'negociation') - 60) * 0.0008;
  if (ratio >= exigence) return { accepte: true, raison: 'Offre acceptée !' };
  if (ratio >= 0.92) return { accepte: false, raison: 'Presque : il manque un petit quelque chose (un choix de 2e tour, un jeune…).' };
  if (ratio >= 0.7) return { accepte: false, raison: 'Pas assez : ils attendent nettement plus.' };
  return { accepte: false, raison: 'Offre rejetée sans discussion.' };
}

/** Exécute l'échange (sans vérifier : appeler reponseIA avant). */
export function executerTrade(ligue: Ligue, o: OffreTrade): void {
  const nomA = ligue.equipes.find((e) => e.id === o.equipeA)!.nom;
  const nomB = ligue.equipes.find((e) => e.id === o.equipeB)!.nom;
  const noms = (ids: string[], cs: ChoixFutur[]) =>
    [...ids.map((id) => ligue.joueurs[id]?.nom ?? id), ...cs.map((c) => libelleChoix(ligue, c))].join(', ') || 'rien';
  const texte = `Échange : les ${nomA} envoient ${noms(o.joueursA, o.choixA)} aux ${nomB} contre ${noms(o.joueursB, o.choixB)}.`;
  const liste = (ids: string[], cs: ChoixFutur[]) => [
    ...ids.map((id) => ({ id, nom: ligue.joueurs[id]?.nom ?? id })),
    ...cs.map((c) => ({ nom: libelleChoix(ligue, c) })),
  ];
  const echange = { equipeA: o.equipeA, equipeB: o.equipeB, recoitA: liste(o.joueursB, o.choixB), recoitB: liste(o.joueursA, o.choixA), jour: ligue.jour };
  for (const id of o.joueursA) ligue.joueurs[id].equipeId = o.equipeB;
  for (const id of o.joueursB) ligue.joueurs[id].equipeId = o.equipeA;
  const meme = (a: ChoixFutur, b: ChoixFutur) => a.saison === b.saison && a.tour === b.tour && a.origine === b.origine;
  for (const c of ligue.choix) {
    if (o.choixA.some((x) => meme(x, c))) c.proprietaire = o.equipeB;
    else if (o.choixB.some((x) => meme(x, c))) c.proprietaire = o.equipeA;
  }
  if (ligue.interets) ligue.interets = ligue.interets.filter((i) => !o.joueursA.includes(i.joueurId) && !o.joueursB.includes(i.joueurId));
  for (const id of [...o.joueursA, ...o.joueursB]) {
    const j = ligue.joueurs[id];
    // Un joueur qui voulait partir est ravi ; les autres encaissent le choc du départ.
    if (j.demandeTransfert) {
      delete j.demandeTransfert;
      j.moral = Math.min(95, j.moral + 15);
    } else j.moral = Math.max(30, j.moral - 5);
    j.frustration = 0;
    delete j.griefs;
    ligue.transactions.push({ saison: ligue.saison, type: 'trade', joueurId: id, nom: j.nom, equipeId: j.equipeId, texte, echange });
  }
  if (!o.joueursA.length && !o.joueursB.length)
    ligue.transactions.push({ saison: ligue.saison, type: 'trade', joueurId: '', nom: 'Choix de draft', equipeId: o.equipeB, texte, echange });
  // La saison est lancée : le club de l'IA qui dépasse 16 contrats coupe aussitôt (le tien, c'est à toi de choisir).
  if (!avantCoupEnvoi(ligue)) ajusterEffectifs(ligue, ligue.equipeJoueur, [o.equipeA, o.equipeB]);
  attribuerNumeros(ligue);
}

function nomEquipe(ligue: Ligue, id: string): string {
  return ligue.equipes.find((e) => e.id === id)?.nom ?? id;
}

export function choixDe(ligue: Ligue, equipe: string): ChoixFutur[] {
  return ligue.choix.filter((c) => c.proprietaire === equipe).sort((a, b) => a.saison - b.saison || a.tour - b.tour);
}

/**
 * « Qu'est-ce qu'il vous faudrait ? » : l'IA complète l'offre avec des éléments de l'équipe A
 * (joueurs ou choix), en commençant par ceux qui comblent l'écart au plus juste.
 */
export function completerOffre(ligue: Ligue, o: OffreTrade, exigence?: number): OffreTrade | null {
  const res: OffreTrade = { ...o, joueursA: [...o.joueursA], choixA: [...o.choixA] };
  const statB = statutEquipe(ligue, o.equipeB);
  const fpA = franchisePlayer(ligue, o.equipeA);
  // En pleine saison, un club à 16 contrats demande plutôt des choix que des joueurs (il devrait en couper).
  const placeChez = (id: string) => avantCoupEnvoi(ligue) || contratsApres(ligue, res, id) < EFFECTIF_MAX;
  for (let essai = 0; essai < 12; essai++) {
    const b = evaluerTrade(ligue, res);
    if (!b.probleme && reponseIA(ligue, res, exigence).accepte) return res;
    if (b.probleme?.startsWith('Salaires') && b.probleme.includes(nomEquipe(ligue, o.equipeA))) {
      // A reçoit trop de salaire : il ajoute le joueur qui équilibre le mieux, au moindre coût en valeur.
      const sortants = res.joueursA.map((id) => ligue.joueurs[id]);
      const entrants = res.joueursB.map((id) => ligue.joueurs[id]);
      const besoin = (masseSalariale(entrants) - 250_000) / 1.25 - masseSalariale(sortants);
      const dispo = effectif(ligue, o.equipeA).filter((j) => !res.joueursA.includes(j.id) && j.id !== fpA?.id && j.contrat?.type !== 'twoWay');
      // De préférence un seul joueur qui suffit (au moindre coût en valeur), sinon le plus proche.
      const sansProbleme = (j: Joueur) => !evaluerTrade(ligue, { ...res, joueursA: [...res.joueursA, j.id] }).probleme;
      const suffisants = dispo
        .filter((j) => (j.contrat?.salaire ?? 0) >= besoin && sansProbleme(j))
        .sort((a, b) => Math.abs(valeurJoueur(ligue, a, statB)) - Math.abs(valeurJoueur(ligue, b, statB)));
      const remp =
        suffisants.length && placeChez(o.equipeB)
          ? { j: suffisants[0] }
          : dispo.map((j) => ({ j, ecart: Math.abs((j.contrat?.salaire ?? 0) - besoin) })).sort((a, b) => a.ecart - b.ecart)[0];
      if (!remp) return null;
      res.joueursA.push(remp.j.id);
      continue;
    }
    if (b.probleme) return null;
    const manque = b.donneB * (exigence ? exigence + 0.01 : 1.1) - b.recuB;
    const candidats: { v: number; ajouter: () => void }[] = [];
    for (const j of effectif(ligue, o.equipeA)) {
      if (res.joueursA.includes(j.id) || j.id === fpA?.id) continue;
      if (j.contrat?.type !== 'twoWay' && !placeChez(o.equipeB)) continue; // effectif adverse plein : des choix plutôt
      candidats.push({ v: valeurJoueur(ligue, j, statB), ajouter: () => res.joueursA.push(j.id) });
    }
    for (const c of choixDe(ligue, o.equipeA)) {
      if (res.choixA.some((x) => x.saison === c.saison && x.tour === c.tour && x.origine === c.origine)) continue;
      candidats.push({ v: valeurChoix(ligue, c, statB), ajouter: () => res.choixA.push(c) });
    }
    if (!candidats.length) return null;
    const assez = candidats.filter((c) => c.v >= manque).sort((a, b) => a.v - b.v)[0];
    const choisi = assez ?? candidats.sort((a, b) => b.v - a.v)[0];
    const avant = { joueursA: [...res.joueursA], choixA: [...res.choixA] };
    choisi.ajouter();
    if (evaluerTrade(ligue, res).probleme) {
      // Cet ajout casse l'échange (salaires, effectif) : on essaie plutôt les choix de draft.
      res.joueursA = avant.joueursA;
      res.choixA = avant.choixA;
      const choixSeuls = choixDe(ligue, o.equipeA).filter(
        (c) => !res.choixA.some((x) => x.saison === c.saison && x.tour === c.tour && x.origine === c.origine),
      );
      if (!choixSeuls.length) return null;
      res.choixA.push(choixSeuls.sort((a, b) => valeurChoix(ligue, b, statB) - valeurChoix(ligue, a, statB))[0]);
    }
  }
  return reponseIA(ligue, res, exigence).accepte ? res : null;
}

// ---------------------------------------------------------------------------------------------
// Trades entre équipes de l'IA

/**
 * De temps en temps, un prétendant va chercher un bon joueur expérimenté chez une équipe qui reconstruit,
 * en échange de jeunes et de choix. Les deux équipes jugent avec la même règle de valeur.
 */
export function tradesIA(ligue: Ligue, rng: Aleatoire, probabilite = 0.08): void {
  if (!tradesOuverts(ligue) || !rng.chance(probabilite)) return;
  const forces = forcesEquipes(ligue);
  const ia = ligue.equipes.filter((e) => e.id !== ligue.equipeJoueur).map((e) => e.id);
  const acheteurs = ia.filter((id) => ['contender', 'playoffs'].includes(statutEquipe(ligue, id, forces)));
  const vendeurs = ia.filter((id) => statutEquipe(ligue, id, forces) === 'reconstruction');
  if (!acheteurs.length || !vendeurs.length) return;
  const acheteur = acheteurs[rng.entier(0, acheteurs.length - 1)];
  const vendeur = vendeurs[rng.entier(0, vendeurs.length - 1)];
  const fp = franchisePlayer(ligue, vendeur);
  const cibles = effectif(ligue, vendeur).filter((j) => j.age >= 26 && j.general >= 74 && j.id !== fp?.id && j.contrat?.type !== 'twoWay');
  if (!cibles.length) return;
  const cible = cibles[rng.entier(0, cibles.length - 1)];
  const base: OffreTrade = { equipeA: acheteur, equipeB: vendeur, joueursA: [], choixA: [], joueursB: [cible.id], choixB: [] };
  // L'acheteur envoie d'abord du salaire équivalent (joueurs de rotation), puis complète.
  const remplissage = effectif(ligue, acheteur)
    .filter((j) => j.contrat?.type !== 'twoWay' && j.id !== franchisePlayer(ligue, acheteur)?.id)
    .sort(
      (a, b) => Math.abs((a.contrat?.salaire ?? 0) - (cible.contrat?.salaire ?? 0)) - Math.abs((b.contrat?.salaire ?? 0) - (cible.contrat?.salaire ?? 0)),
    )[0];
  if (remplissage) base.joueursA.push(remplissage.id);
  const offre = completerOffre(ligue, base);
  if (!offre) return;
  // L'acheteur doit lui aussi y gagner (de son point de vue).
  const b = evaluerTrade(ligue, offre);
  if (b.probleme || b.recuA < b.donneA * 0.95) return;
  executerTrade(ligue, offre);
}

/** Choix des 4 prochaines drafts (chaque équipe possède les siens au départ). */
export function initialiserChoix(ligue: Ligue): void {
  ligue.choix ??= [];
  for (let s = ligue.saison; s < ligue.saison + 4; s++) {
    for (const e of ligue.equipes) {
      for (const tour of [1, 2] as const) {
        if (!ligue.choix.some((c) => c.saison === s && c.tour === tour && c.origine === e.id))
          ligue.choix.push({ saison: s, tour, origine: e.id, proprietaire: e.id });
      }
    }
  }
}

/** Après la draft d'une saison : ses choix sont consommés, une nouvelle année s'ajoute. */
export function renouvelerChoix(ligue: Ligue): void {
  ligue.choix = (ligue.choix ?? []).filter((c) => c.saison >= ligue.saison);
  initialiserChoix(ligue);
}

export function rngTrades(ligue: Ligue): Aleatoire {
  return new Aleatoire((hacher(`trade${ligue.saison}-${ligue.jour}`) ^ ligue.graine) >>> 0);
}

// ---------------------------------------------------------------------------------------------
// Recherche d'échange depuis la fiche d'un joueur (même logique de valeur que tout le reste)

export interface PropositionRecherche {
  offre: OffreTrade;
  /** valeur de l'échange pour moi (reçu − donné) */
  gain: number;
}

/** Une offre spontanée vaut au moins cette part de la valeur de mon joueur. */
const OFFRE_MIN = 0.85;

/**
 * Mon joueur est sur le marché : ce que chaque équipe de l'IA serait prête à donner.
 * L'équipe ne propose que si l'échange l'intéresse vraiment (de son point de vue) et s'il est valable pour moi.
 */
export function rechercherPreneurs(ligue: Ligue, joueurId: string, max = 6): PropositionRecherche[] {
  const moi = ligue.equipeJoueur;
  if (!tradesOuverts(ligue)) return [];
  const res: PropositionRecherche[] = [];
  for (const e of ligue.equipes) {
    if (e.id === moi) continue;
    // C'est moi qui vends : l'offre peut être un peu sous la valeur que je donne au joueur, à moi de négocier.
    const o = completerOffre(ligue, { equipeA: e.id, equipeB: moi, joueursA: [], choixA: [], joueursB: [joueurId], choixB: [] }, OFFRE_MIN);
    if (!o) continue;
    const b = evaluerTrade(ligue, o);
    if (b.probleme) continue;
    // Elle doit y trouver son compte : si je propose cet échange tel quel, elle l'accepte.
    const inverse: OffreTrade = { equipeA: moi, equipeB: e.id, joueursA: o.joueursB, choixA: o.choixB, joueursB: o.joueursA, choixB: o.choixA };
    if (!reponseIA(ligue, inverse).accepte) continue;
    res.push({ offre: o, gain: b.recuB - b.donneB });
  }
  return res.sort((a, b) => b.gain - a.gain).slice(0, max);
}

/**
 * Je veux un joueur adverse : ce que son équipe demanderait dans mon effectif (ou pourquoi c'est non).
 */
export function rechercherPrix(ligue: Ligue, joueurId: string): { offre: OffreTrade | null; raison: string } {
  const j = ligue.joueurs[joueurId];
  const moi = ligue.equipeJoueur;
  if (!j || j.equipeId === moi || j.equipeId === 'FA') return { offre: null, raison: 'Ce joueur n’est pas dans une autre équipe.' };
  if (!tradesOuverts(ligue)) return { offre: null, raison: 'La trade deadline est passée : les échanges reprendront après la saison.' };
  const fp = franchisePlayer(ligue, j.equipeId);
  const o = completerOffre(ligue, { equipeA: moi, equipeB: j.equipeId, joueursA: [], choixA: [], joueursB: [joueurId], choixB: [] });
  if (!o) {
    return {
      offre: null,
      raison:
        fp?.id === j.id
          ? `${j.nom} est leur joueur franchise : intransférable pour toi en ce moment.`
          : 'Rien dans ton effectif ne les intéresse assez (ou les salaires ne passent pas).',
    };
  }
  return { offre: o, raison: 'Voilà ce qu’ils demandent.' };
}
