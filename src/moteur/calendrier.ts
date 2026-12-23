import { LIGUE } from './marque';
// Génération du calendrier de saison régulière, selon le format choisi (cahier des charges, section 8).
// Format NBA à 30 équipes (le vrai) :
// - 4 matchs contre chacun des 4 adversaires de division (16)
// - 4 matchs contre 6 équipes de la conférence hors division, 3 contre les 4 autres (36)
// - 2 matchs contre chacune des 15 équipes de l'autre conférence (30)
// Autres cas (32 équipes, saisons courtes) : grille générique, voir genererAffichesFormat.

import type { Aleatoire } from './rng';
import type { Equipe } from './types';

export interface MatchPrevu {
  id: string;
  jour: number;
  domicile: string;
  exterieur: string;
  /** match délocalisé à l'étranger (ville), sur terrain neutre */
  lieu?: string;
}

/** Format NBA réel à 30 équipes (3 divisions de 5 par conférence) : 41 matchs à domicile chacun. */
export function genererAffiches(equipes: Equipe[]): { domicile: string; exterieur: string }[] {
  const affiches: { domicile: string; exterieur: string }[] = [];
  const ajouter = (a: string, b: string, domA: number, domB: number) => {
    for (let i = 0; i < domA; i++) affiches.push({ domicile: a, exterieur: b });
    for (let i = 0; i < domB; i++) affiches.push({ domicile: b, exterieur: a });
  };
  const confs = ['Est', 'Ouest'] as const;
  for (const conf of confs) {
    const eqConf = equipes.filter((e) => e.conference === conf);
    const divisions = [...new Set(eqConf.map((e) => e.division))].sort();
    const parDiv = divisions.map((d) => eqConf.filter((e) => e.division === d).sort((a, b) => a.id.localeCompare(b.id)));
    // Division : 4 matchs (2-2)
    for (const div of parDiv) for (let i = 0; i < div.length; i++) for (let k = i + 1; k < div.length; k++) ajouter(div[i].id, div[k].id, 2, 2);
    // Hors division : grille circulante 5x5 entre chaque paire de divisions.
    // (j - i) mod 5 = 0 : 3 matchs, 2 chez la 1re division ; = 1 : 3 matchs, 2 chez la 2e ; sinon 4 matchs (2-2).
    const paires: [number, number][] = [
      [0, 1],
      [1, 2],
      [2, 0],
    ];
    for (const [x, y] of paires) {
      const A = parDiv[x];
      const B = parDiv[y];
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 5; j++) {
          const d = (j - i + 5) % 5;
          if (d === 0) ajouter(A[i].id, B[j].id, 2, 1);
          else if (d === 1) ajouter(A[i].id, B[j].id, 1, 2);
          else ajouter(A[i].id, B[j].id, 2, 2);
        }
    }
  }
  const est = equipes.filter((e) => e.conference === 'Est');
  const ouest = equipes.filter((e) => e.conference === 'Ouest');
  for (const a of est) for (const b of ouest) ajouter(a.id, b.id, 1, 1);
  return affiches;
}

/**
 * Place les matchs sur ~170 jours (moins pour un format très court) : une équipe joue au plus une fois par jour,
 * rarement plus de deux jours de suite, et les équipes en retard sont prioritaires.
 */
/** Durée de l'All-Star break (jours sans match de saison régulière). */
export const JOURS_PAUSE_ALLSTAR = 6;

/** Réglages demandés au directeur du calendrier (mode Commissaire). */
export interface ReglagesCalendrier {
  /** probabilité d'éviter un back-to-back (0,55 par défaut ; plus haut = moins de back-to-backs) */
  b2b?: number;
  /** étalement de la saison (1 = normal ; 0,95 resserré ; 1,05 étalé) */
  etalement?: number;
}

export function genererCalendrier(
  equipes: Equipe[],
  rng: Aleatoire,
  jourDebut = 0,
  format: FormatSaison = 'nba',
  reglages: ReglagesCalendrier = {},
): MatchPrevu[] {
  const restants = rng.melanger(genererAffichesFormat(equipes, format));
  const total = restants.length;
  const parEquipe = (total * 2) / equipes.length;
  const joues: Record<string, number> = {};
  const dernierJour: Record<string, number> = {};
  const avantDernier: Record<string, number> = {};
  for (const e of equipes) {
    joues[e.id] = 0;
    dernierJour[e.id] = -10;
    avantDernier[e.id] = -10;
  }
  // La saison régulière dure ~6 mois (fin octobre → mi-avril) quel que soit le nombre de matchs :
  // une saison courte (65 matchs) est donc plus aérée, avec plus de jours de repos et moins de back-to-back.
  const nbJours = Math.max(60, Math.round(170 * Math.min(1, parEquipe / 62) * (reglages.etalement ?? 1)));
  // All-Star break : 6 jours sans aucun match vers 70 % de la saison (le All-Star Game tombe au 4e jour).
  const debutPause = Math.round(nbJours * 0.7) - 3;
  const pause = new Set(Array.from({ length: JOURS_PAUSE_ALLSTAR }, (_, i) => debutPause + i));
  const parMatchParJour = total / (nbJours - pause.size);
  const calendrier: MatchPrevu[] = [];
  let jour = 0;
  let compteur = 0;
  while (restants.length > 0) {
    if (pause.has(jour)) {
      jour++;
      continue;
    }
    const cible = Math.round(parMatchParJour * (0.65 + rng.suivant() * 0.7)) + (jour >= nbJours ? 15 : 0);
    const occupes = new Set<string>();
    const attendu = ((jour + 1) / nbJours) * parEquipe;
    // Priorité aux affiches dont les équipes ont le plus de retard.
    const ordre = restants
      .map((m, i) => ({ i, score: attendu - joues[m.domicile] + attendu - joues[m.exterieur] + rng.suivant() * 2 }))
      .sort((a, b) => b.score - a.score);
    const pris: number[] = [];
    for (const { i } of ordre) {
      if (pris.length >= cible) break;
      const m = restants[i];
      if (occupes.has(m.domicile) || occupes.has(m.exterieur)) continue;
      const fatigue = (id: string) => dernierJour[id] === jour - 1 && avantDernier[id] === jour - 2;
      if (fatigue(m.domicile) || fatigue(m.exterieur)) continue;
      // Back-to-back limités (≈ 14 par équipe en NBA) : une équipe qui a joué la veille attend un jour, sauf si elle est en retard.
      const veille = (id: string) => dernierJour[id] === jour - 1 && joues[id] >= attendu - 1.5;
      if ((veille(m.domicile) || veille(m.exterieur)) && rng.suivant() < (reglages.b2b ?? 0.55)) continue;
      occupes.add(m.domicile);
      occupes.add(m.exterieur);
      pris.push(i);
    }
    for (const i of pris.sort((a, b) => b - a)) {
      const m = restants.splice(i, 1)[0];
      for (const id of [m.domicile, m.exterieur]) {
        joues[id]++;
        avantDernier[id] = dernierJour[id];
        dernierJour[id] = jour;
      }
      calendrier.push({ id: `S${++compteur}`, jour: jourDebut + jour, domicile: m.domicile, exterieur: m.exterieur });
    }
    jour++;
  }
  return calendrier.sort((a, b) => a.jour - b.jour);
}

export type FormatSaison = 'nba' | 'courte' | 'foot' | 'conference';

export const LIBELLE_FORMAT: Record<FormatSaison, string> = {
  nba: `${LIGUE} classique (82 matchs)`,
  courte: 'Saison courte (65 matchs environ)',
  foot: 'Format « foot » : aller-retour contre toutes les équipes',
  conference: 'Aller-retour dans sa conférence seulement',
};

function estFormatNbaReel(equipes: Equipe[]): boolean {
  if (equipes.length !== 30) return false;
  for (const c of ['Est', 'Ouest'] as const) {
    const eq = equipes.filter((e) => e.conference === c);
    const divs = [...new Set(eq.map((e) => e.division))];
    if (eq.length !== 15 || divs.length !== 3 || divs.some((d) => eq.filter((e) => e.division === d).length !== 5)) return false;
  }
  return true;
}

/**
 * Décalages de la grille circulante (dans la conférence) ajoutés au socle « 2 matchs contre tout le monde »,
 * pour approcher la cible (82 ou 65 matchs). Un décalage d ajoute 2 matchs par équipe (1 pour la moitié de la grille).
 */
function decalages(format: FormatSaison, n: number, nbEquipes: number): number[] {
  if (format !== 'nba' && format !== 'courte') return [];
  let reste = (format === 'nba' ? 82 : 65) - 2 * (nbEquipes - 1);
  const seq = Array.from({ length: Math.floor((n - 1) / 2) }, (_, i) => i + 1);
  if (n % 2 === 0) seq.push(n / 2);
  const valeur = (d: number) => (d * 2 === n ? 1 : 2);
  const res: number[] = [];
  let progres = true;
  while (reste > 0 && progres) {
    progres = false;
    for (const d of seq)
      if (valeur(d) <= reste) {
        res.push(d);
        reste -= valeur(d);
        progres = true;
      }
  }
  return res;
}

/** Nombre de matchs par équipe pour un format et un nombre d'équipes (pour l'affichage). */
export function matchsParEquipe(equipes: Equipe[], format: FormatSaison): number {
  return (genererAffichesFormat(equipes, format).length * 2) / equipes.length;
}

/**
 * Affiches de la saison pour un format : socle (2 matchs contre chaque adversaire, ou seulement ceux de la
 * conférence), plus des matchs en plus dans la conférence par une grille circulante triée par division
 * (les voisins de grille sont d'abord les adversaires de division). Domicile et extérieur équilibrés.
 */
export function genererAffichesFormat(equipes: Equipe[], format: FormatSaison): { domicile: string; exterieur: string }[] {
  if (format === 'nba' && estFormatNbaReel(equipes)) return genererAffiches(equipes);
  const compte = new Map<string, number>();
  const cle = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const ajouter = (a: string, b: string, n: number) => compte.set(cle(a, b), (compte.get(cle(a, b)) ?? 0) + n);
  for (let i = 0; i < equipes.length; i++)
    for (let k = i + 1; k < equipes.length; k++) {
      const a = equipes[i];
      const b = equipes[k];
      if (format !== 'conference' || a.conference === b.conference) ajouter(a.id, b.id, 2);
    }
  for (const conf of ['Est', 'Ouest'] as const) {
    const eq = equipes.filter((e) => e.conference === conf).sort((a, b) => a.division.localeCompare(b.division) || a.id.localeCompare(b.id));
    const n = eq.length;
    for (const d of decalages(format, n, equipes.length)) {
      const limite = d * 2 === n ? n / 2 : n;
      for (let i = 0; i < limite; i++) ajouter(eq[i].id, eq[(i + d) % n].id, 1);
    }
  }
  // Domicile/extérieur : moitié-moitié, puis les matchs « impairs » orientés le long d'un circuit eulérien
  // (chaque équipe reçoit autant qu'elle se déplace, à un match près).
  const affiches: { domicile: string; exterieur: string }[] = [];
  const impairs: [string, string][] = [];
  for (const [k, n] of compte) {
    const [a, b] = k.split('|');
    for (let i = 0; i < Math.floor(n / 2); i++) affiches.push({ domicile: a, exterieur: b }, { domicile: b, exterieur: a });
    if (n % 2) impairs.push([a, b]);
  }
  for (const [u, v] of orienterEuler(impairs)) affiches.push({ domicile: u, exterieur: v });
  return affiches;
}

/** Oriente des arêtes pour que chaque sommet ait autant d'arêtes sortantes qu'entrantes (à une près). */
function orienterEuler(aretes: [string, string][]): [string, string][] {
  const adj = new Map<string, { vers: string; id: number }[]>();
  const tout = [...aretes];
  const lien = (a: string, b: string, id: number) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a)!.push({ vers: b, id });
  };
  tout.forEach(([a, b], id) => {
    lien(a, b, id);
    lien(b, a, id);
  });
  // Sommets de degré impair reliés à un sommet fictif.
  const impairs = [...adj.keys()].filter((x) => adj.get(x)!.length % 2 === 1);
  for (const x of impairs) {
    const id = tout.length;
    tout.push([x, '#']);
    lien(x, '#', id);
    lien('#', x, id);
  }
  const utilise = new Array(tout.length).fill(false);
  const res: [string, string][] = [];
  for (const depart of adj.keys()) {
    const pile = [depart];
    while (pile.length) {
      const u = pile[pile.length - 1];
      const l = adj.get(u)!;
      while (l.length && utilise[l[l.length - 1].id]) l.pop();
      if (!l.length) {
        pile.pop();
        continue;
      }
      const { vers, id } = l.pop()!;
      utilise[id] = true;
      if (u !== '#' && vers !== '#') res.push([u, vers]);
      pile.push(vers);
    }
  }
  return res;
}
