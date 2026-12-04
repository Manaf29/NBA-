// Progression et déclin des joueurs à l'intersaison.
// Inspiré des jeux de gestion (FM, BBGM, 2K) : l'âge donne la tendance, mais le temps de jeu,
// l'entraînement (éthique de travail), la saison réalisée et le potentiel décident vraiment.

import { ajusterVersNote, generalCalcule } from './editeur';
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

/** Tendance moyenne selon l'âge (points de note générale par intersaison). */
export function tendanceAge(age: number): number {
  const table: Record<number, number> = {
    18: 4.5, 19: 4.5, 20: 4, 21: 3.5, 22: 3, 23: 2.2, 24: 1.5, 25: 1, 26: 0.5, 27: 0.2, 28: 0, 29: -0.3,
    30: -0.8, 31: -1.3, 32: -1.8, 33: -2.5, 34: -3.2, 35: -4, 36: -4.8,
  };
  if (age < 18) return 5;
  return table[age] ?? -5.5;
}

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

const COMPETENCES: CleAttribut[] = ['tir3', 'miDistance', 'finition', 'lancerFranc', 'passe', 'dribble', 'defExt', 'defInt', 'interception', 'contre', 'rebond'];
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
 * - Âge : tendance de base (jeunes +3/+4, pic vers 26-29, déclin après 30).
 * - Temps de jeu : un jeune qui joue progresse pleinement ; sans jouer, l'entraînement seul en apporte ~55 %.
 * - Éthique de travail : un gros bosseur progresse plus et décline moins.
 * - Saison réalisée : une grosse saison accélère la progression ou freine le déclin (un trentenaire qui
 *   domine perd peu, parfois rien).
 * - Potentiel : plafond. Plus on s'en approche, plus ça ralentit ; le dépasser est rare.
 * - Hasard : quelques belles surprises et quelques coups d'arrêt, comme dans la réalité.
 */
export function faireEvoluer(j: Joueur, stats: StatsCumul | undefined, rng: Aleatoire, biais = 0, bonusCoach = 0): EvolutionJoueur {
  const avant = j.general;
  const potAvant = j.potentiel;
  const mj = stats?.mj ?? 0;
  const min = mj ? stats!.sec / 60 / mj : 0;
  // biais : performance moyenne de la ligue, pour juger chaque saison par rapport aux autres joueurs.
  const perf = Math.max(-0.5, Math.min(0.5, performanceSaison(j, stats) - (stats?.mj ? biais : 0)));
  const ethique = j.attributs.ethique;
  let d = tendanceAge(j.age);
  let raison: string;

  if (d > 0) {
    const tempsDeJeu = 0.55 + 0.45 * Math.min(1, (mj / 60) * Math.min(1, min / 26));
    d *= tempsDeJeu;
    d += (ethique - 60) / 18;
    d += perf * 4;
    d += bonusCoach;
    const marge = j.potentiel - j.general;
    d *= Math.max(0.12, Math.min(1, marge / 6));
    d += rng.normale(0, j.age <= 22 ? 2 : 1.5);
    if (d < 0) d *= 0.3; // un jeune peut stagner, mais il recule rarement
    raison =
      tempsDeJeu < 0.7
        ? d >= 4
          ? 'Gros travail à l’entraînement malgré peu de minutes'
          : 'Peu de temps de jeu : progression freinée'
        : perf > 0.15
          ? 'Grosse saison, a franchi un cap'
          : d >= 5
            ? 'Belle progression, il prend du galon'
            : 'Progression normale d’un jeune joueur';
  } else {
    d += perf * 3;
    d += (ethique - 60) / 25;
    if (j.general >= 88 && perf >= 0) d *= 0.6; // les très grands déclinent plus lentement tant qu'ils dominent
    d += rng.normale(0, j.age >= 30 ? 1.2 : 1);
    if (j.age >= 30 && d > 1) d = 1 + (d - 1) * 0.3; // un trentenaire peut encore gratter un peu, rarement plus
    raison = d <= -3 ? 'Le poids des années se fait sentir' : d < -0.5 ? 'Léger déclin physique' : perf > 0.1 ? 'Reste au sommet de son art' : 'Stable';
  }

  // Rares explosions (jeunes) au-delà du potentiel attendu.
  const exploser = j.age <= 24 && rng.chance(0.03);
  if (exploser) {
    d += rng.entier(3, 6);
    raison = 'Explosion inattendue : il dépasse toutes les attentes';
  }
  if (j.age >= 30 && d < -5) raison = 'Gros coup de vieux';
  d = Math.min(d, 12); // même une explosion reste humaine : +12 au plus en un été

  // Dépasser son potentiel : un jeune qui a déjà atteint son plafond mais continue de cartonner
  // (grosse saison, gros travail) repousse ses limites. Pas les vétérans.
  let depasse = 0;
  if (!exploser && j.age <= 28 && j.potentiel - avant <= 1 && perf > (j.age <= 24 ? 0.25 : 0.35) && rng.chance(0.5 + (ethique - 60) / 100)) {
    depasse = j.age <= 24 ? Math.min(3, 1 + Math.round(perf * 3)) : 1;
    if (depasse > 0) {
      j.potentiel = Math.min(99, j.potentiel + depasse);
      if (d < depasse) d = Math.max(d, Math.min(depasse, 1 + perf * 3));
      raison = 'Dépasse son potentiel : ses performances repoussent ses limites';
    }
  }
  const cible = Math.max(40, Math.min(99, Math.round(avant + d)));
  const plafond = exploser ? 99 : Math.max(j.potentiel, avant);
  const finale = Math.min(cible, d > 0 ? plafond : 99);
  if (finale !== avant) {
    if (j.generalManuel) j.general = finale;
    else {
      ajusterVersNote(j, finale, poidsEvolution(j.age, finale - avant));
      j.general = generalCalcule(j);
    }
  }
  // Le rôle suit un peu la progression : un jeune qui s'améliore prend plus de tirs et crée plus.
  const ecart = j.general - avant;
  if (ecart > 0) {
    j.tendances = { ...j.tendances, usage: j.tendances.usage * (1 + ecart * 0.015), creation: j.tendances.creation * (1 + ecart * 0.01) };
  }

  // Potentiel réévalué : les jeunes gardent de la marge (± selon la saison), les autres plafonnent.
  const ageApres = j.age + 1;
  if (ageApres >= 27) j.potentiel = depasse ? Math.max(j.general, Math.min(j.potentiel, j.general + 1)) : j.general;
  else j.potentiel = Math.max(j.general, Math.min(99, Math.round(j.potentiel + perf * 3 + rng.normale(0, 1.5) + (exploser ? 4 : 0))));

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

/**
 * Garde-fou contre l'inflation (ou la déflation) des notes au fil des saisons : si le niveau des 150 meilleurs
 * a dérivé par rapport au début de la partie, toutes les notes du haut de la ligue sont recalées d'autant.
 * La hiérarchie et les progressions individuelles restent intactes ; seule l'échelle est corrigée.
 */
export function equilibrerNotes(joueurs: Joueur[], reference: number, rng: Aleatoire, bilan?: EvolutionJoueur[]): number {
  const ecart = niveauLigue(joueurs) - reference;
  if (Math.abs(ecart) < 0.3) return 0;
  const parId = new Map(bilan?.map((e) => [e.joueurId, e]));
  const concernes = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 300);
  for (const j of concernes) {
    const base = Math.floor(Math.abs(ecart));
    const k = (base + (rng.chance(Math.abs(ecart) - base) ? 1 : 0)) * Math.sign(ecart);
    if (!k) continue;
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
