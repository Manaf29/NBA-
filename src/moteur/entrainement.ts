// Entraînement, G-League et délégation des matchs (cahier des charges, sections 7 et 8).
// - Les jours sans match, ton équipe s'entraîne : l'intensité joue sur la forme, les blessures et la progression,
//   le thème oriente la progression (tir, défense, physique) ou la cohésion (jeu collectif).
// - Tu peux envoyer tes jeunes en G-League : ils ne jouent plus en NBA mais progressent avec le staff G-League.
// - Avant chaque match : « je dirige » (ta tactique telle quelle, ton sens tactique) ou « je délègue »
//   (l'assistant applique ta tactique et l'ajuste à l'adversaire ; sa note décide de la qualité de ses choix).

import { generalCalcule } from './editeur';
import { affilieA } from './intersaison';
import type { Ligue } from './saison';
import { noteStaff } from './staff';
import type { Tactique } from './tactiques';
import type { CleAttribut, Joueur } from './types';
import { enVacances } from './vieperso';

export type Intensite = 'legere' | 'normale' | 'intense';
export type Focus = 'equilibre' | 'tir' | 'defense' | 'physique' | 'collectif';
export type ModeMatch = 'dirige' | 'delegue';

export interface PlanEntrainement {
  intensite: Intensite;
  focus: Focus;
  /** le staff choisit la séance chaque jour (selon le calendrier et les faiblesses de l'équipe) */
  delegue: boolean;
}

export interface Entrainement {
  plan: PlanEntrainement;
  /** cumul de la saison en cours */
  saison: number;
  seances: number;
  charge: number;
  parFocus: Record<Focus, number>;
  /** dernière séance jouée (pour l'affichage) */
  derniere?: { jour: number; intensite: Intensite; focus: Focus };
  /** dernier jour off (les joueurs arrivent frais au match suivant) */
  dernierRepos?: number;
  /** mode par défaut des matchs et choix match par match */
  modeMatch: ModeMatch;
  matchs: Record<string, ModeMatch>;
  /** dernier ajustement de ton assistant (affiché après le match) */
  dernierAjustement?: { matchId: string; texte: string };
}

export const LIBELLE_INTENSITE: Record<Intensite, string> = { legere: 'Légère', normale: 'Normale', intense: 'Intense' };
export const LIBELLE_FOCUS: Record<Focus, string> = {
  equilibre: 'Équilibré',
  tir: 'Tir',
  defense: 'Défense',
  physique: 'Physique',
  collectif: 'Jeu collectif',
};
export const EXPLICATION_ENTRAINEMENT: Record<Intensite | Focus, string> = {
  legere: 'Joueurs frais (meilleure forme, moins de blessures), mais peu de progrès.',
  normale: 'Le bon compromis entre fraîcheur et progrès.',
  intense: 'Plus de progrès à l’intersaison, mais forme en baisse et plus de blessures.',
  equilibre: 'Un peu de tout.',
  tir: 'Tir à 3 pts, mi-distance, lancers francs : progrès ciblés à l’intersaison.',
  defense: 'Défense extérieure et intérieure, interceptions ; aide aussi la défense en match.',
  physique: 'Vitesse, détente, force, endurance : progrès ciblés à l’intersaison.',
  collectif: 'Passes et QI basket ; meilleure cohésion en attaque pendant la saison.',
};

const CHARGE: Record<Intensite, number> = { legere: 0.5, normale: 1, intense: 1.6 };
export const ATTRIBUTS_FOCUS: Record<Exclude<Focus, 'equilibre'>, CleAttribut[]> = {
  tir: ['tir3', 'miDistance', 'lancerFranc'],
  defense: ['defExt', 'defInt', 'interception'],
  physique: ['vitesse', 'detente', 'force', 'endurance'],
  collectif: ['passe', 'qi'],
};

function vide(): Record<Focus, number> {
  return { equilibre: 0, tir: 0, defense: 0, physique: 0, collectif: 0 };
}

export function entrainementParDefaut(saison: number): Entrainement {
  return {
    plan: { intensite: 'normale', focus: 'equilibre', delegue: true },
    saison,
    seances: 0,
    charge: 0,
    parFocus: vide(),
    modeMatch: 'dirige',
    matchs: {},
  };
}

export function entrainement(ligue: Ligue): Entrainement {
  ligue.entrainement ??= entrainementParDefaut(ligue.saison);
  return ligue.entrainement;
}

const moyenne = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

/** Séance choisie par le staff : légère entre deux matchs rapprochés, sinon selon le préparateur ; thème = point faible. */
export function seanceStaff(ligue: Ligue, joueurs: Joueur[], matchHier: boolean, matchDemain: boolean): { intensite: Intensite; focus: Focus } {
  const prepa = noteStaff(ligue, ligue.equipeJoueur, 'preparateur');
  const intensite: Intensite = matchHier && matchDemain ? 'legere' : !matchHier && !matchDemain && prepa >= 55 ? 'intense' : 'normale';
  const top = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 9);
  const m = (cles: CleAttribut[]) => moyenne(top.flatMap((j) => cles.map((c) => j.attributs[c])));
  // Un bon coach développement voit le vrai point faible ; un mauvais reste sur un programme équilibré.
  if (noteStaff(ligue, ligue.equipeJoueur, 'developpement') < 50) return { intensite, focus: 'equilibre' };
  const scores: [Focus, number][] = [
    ['tir', m(ATTRIBUTS_FOCUS.tir)],
    ['defense', m(ATTRIBUTS_FOCUS.defense) + 4],
    ['physique', m(ATTRIBUTS_FOCUS.physique) - 4],
    ['collectif', m(ATTRIBUTS_FOCUS.collectif) + 2],
  ];
  scores.sort((a, b) => a[1] - b[1]);
  return { intensite, focus: scores[0][0] };
}

/** Jour sans match pour ton équipe : séance d'entraînement (effets sur la forme et le moral, cumul pour la progression). */
export function seanceDuJour(ligue: Ligue, joueurs: Joueur[], matchHier: boolean, matchDemain: boolean): void {
  const e = entrainement(ligue);
  if (e.saison !== ligue.saison) Object.assign(e, { saison: ligue.saison, seances: 0, charge: 0, parFocus: vide() });
  const s = e.plan.delegue ? seanceStaff(ligue, joueurs, matchHier, matchDemain) : { intensite: e.plan.intensite, focus: e.plan.focus };
  e.seances++;
  e.charge += CHARGE[s.intensite];
  e.parFocus[s.focus]++;
  e.derniere = { jour: ligue.jour, ...s };
  for (const j of joueurs) {
    if (j.blessure) continue;
    if (s.intensite === 'legere') j.forme = Math.min(10, j.forme + 0.4);
    else if (s.intensite === 'intense') {
      j.forme = Math.max(-10, j.forme - 0.3);
      j.moral = Math.max(20, j.moral - 0.15);
    }
  }
}

/**
 * Jour off (pas de séance, on récupère) :
 * - le lendemain d'un match quand il y a au moins deux jours sans match ;
 * - pendant une longue coupure (All-Star break : 4 jours ou plus sans match), tous les jours sauf la veille
 *   de la reprise, où l'équipe s'entraîne avant de rejouer le lendemain.
 */
export function jourDeRepos(joue: (jour: number) => boolean, jour: number): boolean {
  if (joue(jour) || joue(jour + 1)) return false;
  if (joue(jour - 1)) return true;
  let debut = jour;
  while (debut > jour - 15 && !joue(debut - 1)) debut--;
  let fin = jour;
  while (fin < jour + 15 && !joue(fin + 1)) fin++;
  return fin - debut + 1 >= 4;
}

/** Jour off : pas d'entraînement, les joueurs récupèrent (forme et moral remontent un peu). */
export function reposDuJour(ligue: Ligue, joueurs: Joueur[]): void {
  entrainement(ligue).dernierRepos = ligue.jour;
  for (const j of joueurs) {
    if (j.blessure) continue;
    j.forme = Math.min(10, j.forme + (j.forme < 0 ? 0.6 : 0.3));
    j.moral = Math.min(95, j.moral + 0.3);
  }
}

/**
 * Saison finie pour l'équipe (pas qualifiée, éliminée au play-in ou en playoffs) : les joueurs partent en vacances.
 */
export function saisonFinie(ligue: Ligue, id: string): boolean {
  if (ligue.phase === 'terminee') return true;
  if (ligue.phase === 'playin') {
    const rang = ligue.seeds[id] ?? 99;
    if (rang <= 6) return false;
    const pi = ligue.playin.filter((p) => p.domicile === id || p.exterieur === id);
    if (!pi.length) return true;
    return pi.some((p) => p.vainqueur && p.vainqueur !== id && p.type !== '7-8');
  }
  if (ligue.phase === 'playoffs') {
    const s = ligue.series.filter((x) => x.haut === id || x.bas === id);
    return !s.length || s.some((x) => x.vainqueur && x.vainqueur !== id);
  }
  return false;
}

/** Vacances : pas d'entraînement, les blessés guérissent deux fois plus vite, tout le monde récupère. */
export function journeeVacances(joueurs: Joueur[]): void {
  for (const j of joueurs) {
    if (j.blessure && j.blessure.joursRestants > 1) j.blessure.joursRestants--;
    j.forme = j.forme + (Math.max(0, j.forme) - j.forme) * 0.2;
    j.moral = Math.min(80, j.moral + 0.3);
  }
}

/** Intensité récente (pour les blessures et la fatigue en match). */
export function intensiteActuelle(ligue: Ligue): Intensite {
  const e = ligue.entrainement;
  if (!e) return 'normale';
  // Au lendemain d'un jour off, les joueurs sont frais.
  if (e.dernierRepos !== undefined && ligue.jour - e.dernierRepos <= 1) return 'legere';
  return e.plan.delegue ? (e.derniere?.intensite ?? 'normale') : e.plan.intensite;
}

export const RISQUE_BLESSURE: Record<Intensite, number> = { legere: 0.85, normale: 1, intense: 1.2 };
export const FATIGUE_MATCH: Record<Intensite, number> = { legere: 0.97, normale: 1, intense: 1.04 };

/** Part des séances sur un thème (0 à 1). */
export function partFocus(ligue: Ligue, f: Focus): number {
  const e = ligue.entrainement;
  return e && e.seances ? e.parFocus[f] / e.seances : 0;
}

/** Bonus en match venant de l'entraînement : cohésion offensive (jeu collectif), défense travaillée. */
export function bonusEntrainement(ligue: Ligue, equipeId: string): { tirs: number; defense: number } {
  if (equipeId !== ligue.equipeJoueur) return { tirs: 0, defense: 0 };
  return { tirs: partFocus(ligue, 'collectif') * 0.006, defense: partFocus(ligue, 'defense') * 0.006 };
}

/** Bonus de progression à l'intersaison selon la charge de travail de la saison (jeunes et joueurs dans leur prime). */
export function bonusCharge(ligue: Ligue, j: Joueur): number {
  const e = ligue.entrainement;
  if (!e || !e.seances || j.equipeId !== ligue.equipeJoueur || j.age > 28) return 0;
  return (e.charge / e.seances - 1) * 1.5;
}

/** Après les évolutions de l'intersaison : progrès ciblés sur les thèmes travaillés (pour les 28 ans et moins). */
export function progresCibles(ligue: Ligue, joueurs: Joueur[], rng: { chance(p: number): boolean }): void {
  for (const j of joueurs) {
    if (j.equipeId !== ligue.equipeJoueur || j.age > 28) continue;
    let change = false;
    for (const f of ['tir', 'defense', 'physique', 'collectif'] as const) {
      const part = partFocus(ligue, f);
      for (const c of ATTRIBUTS_FOCUS[f]) {
        if (rng.chance(part * 0.7)) {
          j.attributs[c] = Math.min(99, j.attributs[c] + 1);
          change = true;
        }
      }
    }
    if (change && !j.generalManuel) {
      j.general = generalCalcule(j);
      j.potentiel = Math.max(j.potentiel, j.general);
    }
  }
}

// ---------- G-League ----------

/** Peut aller en G-League : joueurs de ton équipe avec 3 saisons d'expérience ou moins, ou en two-way. */
export function eligibleGLeague(ligue: Ligue, j: Joueur): boolean {
  return j.equipeId === ligue.equipeJoueur && ((j.experience ?? 0) <= 3 || j.contrat?.type === 'twoWay');
}

export function basculerGLeague(ligue: Ligue, joueurId: string): void {
  const j = ligue.joueurs[joueurId];
  if (!j || !eligibleGLeague(ligue, j)) return;
  j.gLeague = !j.gLeague;
  // Envoyé en G-League : il sort de ta tactique (cinq, minutes, fin de match) jusqu'à son rappel.
  const t = j.gLeague ? ligue.tactiques?.[ligue.equipeJoueur] : undefined;
  if (t) {
    if (t.cinq?.includes(j.id)) {
      t.cinq = t.cinq.filter((id) => id !== j.id);
      t.cinqOrdonne = false;
      if (!t.cinq.length) delete t.cinq;
    }
    if (t.finDeMatch) t.finDeMatch = t.finDeMatch.filter((id) => id !== j.id);
    if (t.minutes && j.id in t.minutes) {
      delete t.minutes[j.id];
      if (!Object.keys(t.minutes).length) delete t.minutes;
    }
  }
}

/** Bonus de progression pour une saison en G-League (vrai temps de jeu + staff G-League). */
export function bonusGLeague(ligue: Ligue, j: Joueur): number {
  const moi = ligue.equipeJoueur;
  // Envoyé avec un contrat pro, ou dans ton équipe de développement sans contrat pro.
  if (!(j.gLeague && j.equipeId === moi) && affilieA(ligue, j) !== moi) return 0;
  return 0.8 + (noteStaff(ligue, moi, 'coachGLeague') - 60 + (noteStaff(ligue, moi, 'assistantGLeague') - 60) * 0.5) / 15;
}

// ---------- Délégation des matchs ----------

export function modeDuMatch(ligue: Ligue, matchId: string): ModeMatch {
  const e = ligue.entrainement;
  // En vacances, ton staff dirige les matchs.
  if (enVacances(ligue)) return 'delegue';
  return e?.matchs[matchId] ?? e?.modeMatch ?? 'dirige';
}

/** Qualité de tes assistants (moyenne attaque/défense), utilisée quand tu délègues. */
export function noteAssistants(ligue: Ligue): number {
  return (noteStaff(ligue, ligue.equipeJoueur, 'assistantAttaque') + noteStaff(ligue, ligue.equipeJoueur, 'assistantDefense')) / 2;
}

/**
 * Ton assistant applique ta tactique et l'ajuste à l'adversaire. Bien noté, il trouve le bon contre ;
 * mal noté, il passe à côté ou se trompe.
 */
export function ajustementAssistant(t: Tactique, adversaires: Joueur[], note: number, h1: number, h2: number): { tactique: Tactique; texte: string } {
  const res = { ...t };
  const top = [...adversaires].sort((a, b) => b.general - a.general).slice(0, 8);
  const tir3 = moyenne(top.map((j) => j.attributs.tir3));
  const star = top[0];
  const passeur = [...top].sort((a, b) => b.attributs.passe - a.attributs.passe)[0];
  const grand = top.filter((j) => j.poste === 'C' || j.poste === 'PF').sort((a, b) => b.attributs.finition - a.attributs.finition)[0];
  const qualite = Math.max(0.1, Math.min(0.95, (note - 35) / 55));
  if (h1 < qualite) {
    if (tir3 < 66 && t.defense !== 'zone23') {
      res.defense = 'zone23';
      return { tactique: res, texte: 'Ton assistant a passé la défense en zone 2-3 : l’adversaire shoote mal à 3 pts.' };
    }
    if (star && star.general >= 90 && !t.priseADeux) {
      res.priseADeux = true;
      return { tactique: res, texte: `Ton assistant a mis une prise à deux sur ${star.nom}.` };
    }
    if (passeur && grand && passeur.attributs.passe >= 80 && grand.attributs.finition >= 78 && t.defense === 'individuelle') {
      res.defense = 'switch';
      return { tactique: res, texte: 'Ton assistant a demandé de switcher sur les écrans pour casser le pick & roll adverse.' };
    }
    return { tactique: res, texte: 'Ton assistant a gardé ta tactique : rien à corriger contre cet adversaire.' };
  }
  if (h2 < 0.5) return { tactique: res, texte: 'Ton assistant a appliqué ta tactique sans l’adapter à l’adversaire.' };
  res.defense = tir3 >= 70 ? 'zone23' : 'press';
  return {
    tactique: res,
    texte:
      tir3 >= 70
        ? 'Mauvaise lecture de ton assistant : une zone 2-3 contre une équipe d’excellents shooteurs.'
        : 'Ton assistant a tenté un press tout terrain, épuisant pour tes joueurs.',
  };
}
