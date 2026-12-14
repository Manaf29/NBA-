// Progression et déclin des joueurs à l'intersaison.
// Inspiré des jeux de gestion (FM, BBGM, 2K) : l'âge donne la tendance, mais le temps de jeu,
// l'entraînement (éthique de travail), la saison réalisée et le potentiel décident vraiment.

import { ajusterVersNote, generalCalcule } from './editeur';
import { recalerPart3 } from './notes';
import type { Aleatoire } from './rng';
import type { CleAttribut, Joueur, StatsCumul } from './types';

export interface EvolutionJoueur {
  joueurId: string;
  equipeId: string;
  /** âge pendant la saison qui vient de se terminer */
  age: number;
  avant: number;
  apres: number;
  potAvant: number;
  potApres: number;
  /** phrase courte qui explique l'évolution */
  raison: string;
}

export interface BilanEvolutions {
  /** saison qui vient de se terminer */
  saison: number;
  entrees: EvolutionJoueur[];
}

/** Tendance moyenne selon l'âge (points de note générale par intersaison), pour un joueur qui joue normalement. */
export function tendanceAge(age: number): number {
  // prettier-ignore
  const table: Record<number, number> = {
    18: 3.8, 19: 3.8, 20: 3.5, 21: 3.1, 22: 2.6, 23: 2, 24: 1.5, 25: 1, 26: 0.6, 27: 0.2, 28: 0, 29: -0.3,
    30: -0.7, 31: -1.1, 32: -1.5, 33: -2, 34: -2.5, 35: -3, 36: -3.5,
  };
  if (age < 18) return 4;
  return table[age] ?? -4;
}

/** Progression maximale en un été : +5 arrive chez quelques jeunes qui performent, +6/+7 sont rares, jamais plus. */
export const PROGRESSION_MAX = 7;
/** Déclin maximal en un été (vieux joueur qui n'assure plus) ; un joueur qui produit encore perd 3 au plus. */
export const DECLIN_MAX = 5;

/** Production sur 36 min, mesurée de la même façon pour la saison jouée et pour la référence. */
function production36(pts: number, reb: number, ast: number, stl: number, blk: number, tov: number, min: number): number {
  if (min <= 0) return 0;
  return ((pts + reb * 0.9 + ast * 1.4 + stl * 2 + blk * 1.6 - tov * 1.6) / min) * 36;
}

/**
 * Saison réalisée par rapport à ce qu'on attendait du joueur : -0,5 (ratée) à +0,5 (énorme).
 * Peu de minutes = mesure peu fiable, ramenée vers 0.
 */
export function performanceSaison(j: Joueur, s: StatsCumul | undefined): number {
  if (!s || s.mj === 0) return 0;
  const min = s.sec / 60 / s.mj;
  const reel = production36(s.pts / s.mj, (s.oreb + s.dreb) / s.mj, s.ast / s.mj, s.stl / s.mj, s.blk / s.mj, s.tov / s.mj, min);
  const r = j.reference;
  const attendu = production36(r.pts, r.reb, r.pas, r.int, r.ctr, r.bp, Math.max(r.min, 10));
  const brut = (reel - attendu) / Math.max(10, attendu);
  const fiabilite = Math.min(1, (s.mj * min) / 1200);
  return Math.max(-0.5, Math.min(0.5, brut * 1.5 * fiabilite));
}

const COMPETENCES: CleAttribut[] = [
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
];
const PHYSIQUE: CleAttribut[] = ['vitesse', 'detente', 'force'];

/** Quels attributs bougent : les jeunes gagnent en technique, les anciens perdent d'abord leur physique. */
function poidsEvolution(age: number, delta: number): Partial<Record<CleAttribut, number>> {
  const p: Partial<Record<CleAttribut, number>> = {};
  if (delta >= 0) {
    for (const c of COMPETENCES) p[c] = 1;
    for (const c of PHYSIQUE) p[c] = age <= 23 ? 0.7 : 0.2;
    p.endurance = 0.4;
    p.qi = 0.9;
    p.sangFroid = 0.4;
  } else {
    for (const c of COMPETENCES) p[c] = 0.55;
    p.tir3 = 0.3;
    p.lancerFranc = 0.15;
    p.miDistance = 0.35;
    for (const c of PHYSIQUE) p[c] = 1.8;
    p.endurance = 1.3;
    p.qi = age <= 33 ? -0.15 : 0.2; // l'expérience compense encore un peu
  }
  return p;
}

/**
 * Fait évoluer un joueur d'une intersaison. Renvoie l'évolution (sans changer l'âge).
 *
 * Progression graduelle et maîtrisée, comme dans la réalité :
 * - Âge : tendance de base (jeunes +2/+3, pic vers 26-29, déclin progressif après 30).
 * - Temps de jeu : c'est en jouant qu'on progresse. Un jeune au bout du banc ne gagne que +1/+3, et seulement
 *   s'il a du potentiel et qu'il bosse ; celui qui ne joue jamais et ne travaille pas stagne.
 * - Éthique de travail et staff : un gros bosseur progresse un peu plus et décline un peu moins.
 * - Saison réalisée : une grosse saison accélère la progression ou freine le déclin.
 * - Potentiel : plafond. Plus on s'en approche, plus ça ralentit.
 * - Bornes : +4 pour un bon jeune, +5 pour une grosse saison avec de la marge, +6/+7 exceptionnels ; un joueur qui produit encore ne perd jamais plus de 4.
 */
export function faireEvoluer(j: Joueur, stats: StatsCumul | undefined, rng: Aleatoire, biais = 0, bonusCoach = 0, correction = 0): EvolutionJoueur {
  const avant = j.general;
  const tir3Avant = j.attributs.tir3;
  const potAvant = j.potentiel;
  const mj = stats?.mj ?? 0;
  const minutes = stats ? stats.sec / 60 : 0;
  // biais : performance moyenne de la ligue, pour juger chaque saison par rapport aux autres joueurs.
  const perf = Math.max(-0.5, Math.min(0.5, performanceSaison(j, stats) - (mj ? biais : 0)));
  const ethique = j.attributs.ethique;
  const coach = Math.max(-1, Math.min(1.5, bonusCoach));
  // Part de la saison vraiment jouée : 1 = titulaire ou gros rôle (~1 800 minutes).
  const jeu = Math.min(1, minutes / 1800);
  let d = tendanceAge(j.age);
  let raison: string;
  // Il joue encore beaucoup et sans s'effondrer : son déclin reste mesuré (3 points au plus).
  // (jugé aussi sur sa production brute : un vétéran ne refait pas ses chiffres d'il y a dix ans, mais il peut encore peser).
  const p36 =
    stats && minutes > 0
      ? production36(stats.pts / mj, (stats.oreb + stats.dreb) / mj, stats.ast / mj, stats.stl / mj, stats.blk / mj, stats.tov / mj, minutes / mj)
      : 0;
  const produit = jeu >= 0.5 && (perf >= -0.25 || p36 >= 24);
  const plancher = avant - (produit ? 3 : DECLIN_MAX);

  if (d > 0) {
    const marge = j.potentiel - j.general;
    // Sans minutes, l'entraînement seul apporte un peu, surtout aux bosseurs (et la G-League via le bonus coach).
    const travail = Math.max(0, (ethique - 50) / 50);
    d *= 0.4 + 0.6 * jeu;
    d += (ethique - 60) / 30;
    d += perf * 5 * Math.max(0.3, jeu);
    d += coach;
    d *= Math.max(0.1, Math.min(1, marge / 6));
    d += rng.normale(0, 1.2);
    if (d < 0) d *= 0.4; // un jeune peut stagner, mais il recule rarement
    if (jeu < 0.15)
      d = Math.min(d, 0.5 + travail * 2.4 + Math.max(0, coach)); // pas de minutes : +3 au plus
    else if (jeu < 0.6 || minutes / Math.max(1, mj) < 18) d = Math.min(d, 3.4 + Math.max(0, coach) * 0.5); // petit rôle : +4 au plus
    // Plus on monte, plus c'est dur : au-delà de +4, chaque point compte trois fois moins (+5 se mérite, +6/+7 sont exceptionnels).
    if (d > 4) d = 4 + (d - 4) * 0.35;
    // Sans grosse saison, pas plus de +4.
    if (perf <= 0.15) d = Math.min(d, 4.4);
    // On ne comble pas toute sa marge d'un coup : un joueur à 6 de son potentiel prend +4, pas +6.
    if (d > 1) d = Math.min(d, Math.max(1, marge * 0.7));
    raison =
      jeu < 0.25
        ? d >= 2
          ? 'Gros travail à l’entraînement malgré peu de minutes'
          : 'Peu de temps de jeu : progression freinée'
        : perf > 0.15
          ? 'Grosse saison, a franchi un cap'
          : d >= 4
            ? 'Belle progression, il prend du galon'
            : 'Progression normale d’un jeune joueur';
  } else {
    // Qui performe encore décline à peine (souvent 0 ou −1) ; les grands qui dominent encore, encore moins.
    if (produit && (perf >= -0.05 || p36 >= 27)) d *= j.general >= 85 ? 0.4 : 0.5;
    else if (produit) d *= 0.8;
    // Un vétéran qui tient son rôle n'est pas pénalisé de ne plus refaire ses chiffres d'antan.
    d += (produit ? Math.max(perf, 0) : perf) * 3 * Math.max(0.4, jeu);
    d += (ethique - 60) / 25;
    d += rng.normale(0, 0.9);
    if (j.age >= 30 && d > 1) d = 1 + (d - 1) * 0.3; // un trentenaire peut encore gratter un peu, rarement plus
    raison = d <= -3 ? 'Le poids des années se fait sentir' : d < -0.5 ? 'Léger déclin physique' : perf > 0.1 ? 'Reste au sommet de son art' : 'Stable';
  }

  // Équilibre de la ligue : une petite correction glissée dans l'évolution de chacun (jamais un retrait après coup),
  // pour que le niveau général ne gonfle pas ni ne s'effondre au fil des saisons.
  d += correction;
  // Plus on est haut, plus il est dur de monter encore : de 88 à 92, ce n'est pas comme de 75 à 79.
  if (d > 0) d *= avant >= 92 ? 0.3 : avant >= 88 ? 0.5 : avant >= 85 ? 0.75 : 1;
  // Une vraie grosse saison d'un joueur pas encore sur le déclin ne se termine jamais par une baisse.
  const grosseSaison = perf > 0.15 && jeu >= 0.5 && j.age <= 29;
  // Jusqu'à 27 ans, une saison dans la norme avec un vrai rôle ne fait pas reculer non plus.
  const saisonNormale = perf >= -0.05 && jeu >= 0.5 && j.age <= 27;
  if ((grosseSaison || saisonNormale) && d < 0) d = 0;

  // Rares bonds (jeunes qui jouent et réussissent) : un cap franchi, jamais une explosion irréaliste.
  const exploser = j.age <= 23 && jeu >= 0.4 && perf > 0 && rng.chance(0.02);
  if (exploser) {
    d += rng.entier(1, 2);
    raison = 'Énorme été de travail : il franchit un cap';
  }
  if (j.age >= 30 && avant + d <= plancher + 0.5) raison = 'Gros coup de vieux';
  d = Math.min(d, PROGRESSION_MAX);

  // Dépasser son potentiel : un jeune qui a déjà atteint son plafond mais continue de cartonner
  // (grosse saison, gros travail) repousse ses limites. Pas les vétérans.
  let depasse = 0;
  if (j.age <= 28 && j.potentiel - avant <= 1 && jeu >= 0.5 && perf > (j.age <= 24 ? 0.25 : 0.35) && rng.chance(0.4 + (ethique - 60) / 100)) {
    depasse = j.age <= 24 ? Math.min(2, 1 + Math.round(perf * 2)) : 1;
    j.potentiel = Math.min(99, j.potentiel + depasse);
    if (d < depasse) d = Math.max(d, Math.min(depasse, 1 + perf * 2));
    raison = 'Dépasse son potentiel : ses performances repoussent ses limites';
  }
  const cible = Math.max(40, Math.min(99, Math.round(avant + d)));
  const plafond = Math.max(j.potentiel + (exploser ? 2 : 0), avant);
  const finale = Math.max(plancher, Math.min(avant + PROGRESSION_MAX, cible, d > 0 ? plafond : 99));
  if (finale !== avant) {
    if (j.generalManuel) j.general = finale;
    else {
      ajusterVersNote(j, finale, poidsEvolution(j.age, finale - avant));
      j.general = generalCalcule(j);
      if (j.general > avant + PROGRESSION_MAX) {
        ajusterVersNote(j, avant + PROGRESSION_MAX - 1, poidsEvolution(j.age, 1));
        j.general = generalCalcule(j);
      } else if (j.general < plancher) {
        ajusterVersNote(j, plancher + 1, poidsEvolution(j.age, -1));
        j.general = generalCalcule(j);
      }
    }
  }
  // La raison affichée suit le résultat final (pas de « grosse saison » à côté d'une baisse).
  if (j.general < avant && /progression|cap|galon|Gros travail/i.test(raison) && !raison.startsWith('Dépasse')) raison = 'Petit recul';

  // Les habitudes de tir suivent la note à 3 pts : un joueur qui progresse derrière l'arc en prend plus (et l'inverse).
  const dTir3 = j.attributs.tir3 - tir3Avant;
  if (dTir3) j.tendances = { ...j.tendances, part3: Math.max(0, Math.min(0.75, j.tendances.part3 + dTir3 * 0.012)) };
  j.tendances = recalerPart3(j.tendances, j.attributs.tir3, j.poste);
  // Le rôle suit un peu la progression : un jeune qui s'améliore prend plus de tirs et crée plus.
  const ecart = j.general - avant;
  if (ecart > 0) {
    j.tendances = { ...j.tendances, usage: j.tendances.usage * (1 + ecart * 0.015), creation: j.tendances.creation * (1 + ecart * 0.01) };
  }

  // Potentiel réévalué : les jeunes gardent de la marge (± selon la saison), les autres plafonnent.
  const ageApres = j.age + 1;
  if (ageApres >= 27) j.potentiel = depasse ? Math.max(j.general, Math.min(j.potentiel, j.general + 1)) : j.general;
  else j.potentiel = Math.max(j.general, Math.min(99, Math.round(j.potentiel + perf * 2 * jeu + rng.normale(0, 1) + (exploser ? 2 : 0))));

  return { joueurId: j.id, equipeId: j.equipeId, age: j.age, avant, apres: j.general, potAvant, potApres: j.potentiel, raison };
}

/** Performance moyenne des joueurs qui ont vraiment joué (sert à centrer les jugements). */
export function biaisPerformance(joueurs: Joueur[], stats: Record<string, StatsCumul>): number {
  const valeurs = joueurs.filter((j) => (stats[j.id]?.mj ?? 0) >= 20).map((j) => performanceSaison(j, stats[j.id]));
  return valeurs.length ? valeurs.reduce((a, b) => a + b, 0) / valeurs.length : 0;
}

/** Moyenne des 150 meilleures notes : le « niveau » de la ligue, qui doit rester stable d'une saison à l'autre. */
export function niveauLigue(joueurs: Joueur[]): number {
  const top = joueurs
    .map((j) => j.general)
    .sort((a, b) => b - a)
    .slice(0, 150);
  return top.reduce((s, x) => s + x, 0) / Math.max(1, top.length);
}

/** Moyenne des joueurs classés 151 à 300 : la profondeur de la ligue (les bons joueurs de rotation). */
export function niveauProfondeur(joueurs: Joueur[]): number {
  const g = joueurs
    .map((j) => j.general)
    .sort((a, b) => b - a)
    .slice(150, 300);
  return g.reduce((s, x) => s + x, 0) / Math.max(1, g.length);
}

/** Profondeur au début d'une partie (joueurs réels), qu'on cherche à garder. */
export const PROFONDEUR_REFERENCE = 73.5;

/** Correction pour la profondeur : si les joueurs de rotation s'affaiblissent, leur évolution est un peu aidée (et l'inverse). */
export function correctionProfondeur(niveau: number): number {
  return Math.max(-1.5, Math.min(1.5, -(niveau - PROFONDEUR_REFERENCE) * 1.2));
}

/**
 * Correction propre à chaque joueur : les meilleurs (80+) suivent le niveau du haut de la ligue, les joueurs de
 * rotation (77 et moins) suivent la profondeur, avec un passage progressif entre les deux.
 */
export function correctionJoueur(general: number, haut: number, profondeur: number): number {
  const w = Math.max(0, Math.min(1, (general - 77) / 5));
  return haut * w + profondeur * (1 - w);
}

/** Tendance naturelle des notes à gonfler d'un été à l'autre (mesurée sur 10 saisons simulées), compensée d'office. */
export const DERIVE_NATURELLE = 0;
/** Au-delà de cet écart avec le niveau de départ, la sécurité recale la ligue (cas d'emballement seulement). */
export const DERIVE_MAX = 2;

/**
 * Correction glissée dans l'évolution de chaque joueur pour garder le niveau de la ligue stable : on compense la
 * dérive naturelle, plus une partie de l'écart déjà accumulé. Quelques dixièmes de point, jamais un retrait brutal.
 */
export function correctionNiveau(ecart: number): number {
  return Math.max(-1.2, Math.min(1.2, -DERIVE_NATURELLE - ecart * 0.8));
}

/**
 * Sécurité contre un emballement des notes : si le niveau des 150 meilleurs s'écarte de plus de `tolerance` du
 * niveau de départ, seul l'excédent est corrigé, et jamais sur un joueur qui vient de progresser (ni, à la hausse,
 * sur un joueur qui vient de reculer).
 */
export function equilibrerNotes(joueurs: Joueur[], reference: number, rng: Aleatoire, bilan?: EvolutionJoueur[], tolerance = 0): number {
  const brut = niveauLigue(joueurs) - reference;
  const ecart = Math.sign(brut) * Math.max(0, Math.abs(brut) - tolerance);
  if (Math.abs(ecart) < 0.3) return 0;
  const parId = new Map(bilan?.map((e) => [e.joueurId, e]));
  const concernes = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 300);
  for (const j of concernes) {
    const base = Math.floor(Math.abs(ecart));
    const k = (base + (rng.chance(Math.abs(ecart) - base) ? 1 : 0)) * Math.sign(ecart);
    if (!k) continue;
    // On n'ajoute pas un recalage à une évolution déjà marquée : les bornes (+7 / -4 ou -6) restent tenues.
    const e0 = parId.get(j.id);
    if (
      e0 &&
      (k > 0 ? e0.apres > e0.avant || e0.apres - e0.avant <= -2 || (e0.age >= 30 && e0.apres <= e0.avant) : e0.apres < e0.avant || e0.apres - e0.avant >= 5)
    )
      continue;
    const cible = Math.max(40, Math.min(99, j.general - k));
    if (j.generalManuel) j.general = cible;
    else {
      ajusterVersNote(j, cible, poidsEvolution(j.age, -k));
      j.general = generalCalcule(j);
    }
    j.potentiel = Math.max(j.general, Math.min(99, j.potentiel - k));
    const e = parId.get(j.id);
    if (e) {
      e.apres = j.general;
      e.potApres = j.potentiel;
    }
  }
  return ecart;
}
