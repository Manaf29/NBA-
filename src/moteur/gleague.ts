import { LIGUE_DEV } from './marque';
// G-League : chaque franchise a son équipe affiliée. Classement, stats des joueurs envoyés et des two-way,
// playoffs et champion. Simulation légère (pas de match détaillé) : la force de l'équipe vient de ses joueurs
// (les jeunes envoyés, les two-way) complétés par des joueurs de G-League.

import { publier } from './actualites';
import { affilieA } from './intersaison';
import { Aleatoire, hacher } from './rng';
import { dernierJourSaison, type Ligue } from './saison';
import type { Joueur } from './types';

const NOMS_AFFILIES: Record<string, string> = {
  ATL: 'College Park Skyhawkz',
  BOS: 'Maine Celtix',
  BKN: 'Long Island Netz',
  CHA: 'Greensboro Swarmz',
  CHI: 'Windy City Bullz',
  CLE: 'Cleveland Chargerz',
  DAL: 'Texas Legendz',
  DEN: 'Grand Rapids Goldz',
  DET: 'Motor City Cruizers',
  GSW: 'Santa Cruz Warriorz',
  HOU: 'Rio Grande Valley Viperz',
  IND: 'Noblesville Boomerz',
  LAC: 'San Diego Clipperz',
  LAL: 'South Bay Lakerz',
  MEM: 'Memphis Hustlerz',
  MIA: 'Sioux Falls Skyforcez',
  MIL: 'Wisconsin Herdz',
  MIN: 'Iowa Wolvez',
  NOP: 'Birmingham Squadronz',
  NYK: 'Westchester Kniks',
  OKC: 'Oklahoma City Bluez',
  ORL: 'Osceola Majik',
  PHI: 'Delaware Blue Coatz',
  PHX: 'Valley Sunz',
  POR: 'Rip City Remixerz',
  SAC: 'Stockton Kingz',
  SAS: 'Austin Spurz',
  TOR: 'Raptorz 906',
  UTA: 'Salt Lake City Starz',
  WAS: 'Capital City Go-Goz',
};

export function nomAffilie(ligue: Ligue, equipeId: string): string {
  return NOMS_AFFILIES[equipeId] ?? `${ligue.equipes.find((e) => e.id === equipeId)?.ville ?? equipeId} ${LIGUE_DEV}`;
}

export interface LigneGL {
  mj: number;
  pts: number;
  reb: number;
  ast: number;
  equipeId: string;
}

export interface EtatGLeague {
  saison: number;
  bilans: Record<string, { v: number; d: number }>;
  stats: Record<string, LigneGL>;
  /** phase finale : quarts, demies, finale */
  playoffs?: { tour: string; a: string; b: string; sa: number; sb: number }[];
  champion?: string;
  palmares: { saison: number; champion: string; finaliste: string; mvp?: string }[];
}

export function etatGLeague(ligue: Ligue): EtatGLeague {
  let e = ligue.gLeague;
  if (!e || e.saison !== ligue.saison) {
    const palmares = e?.palmares ?? [];
    e = ligue.gLeague = { saison: ligue.saison, bilans: {}, stats: {}, palmares };
  }
  for (const eq of ligue.equipes) e.bilans[eq.id] ??= { v: 0, d: 0 };
  return e;
}

/** Joueurs réels qui jouent en G-League pour un club : envoyés (ton équipe), contrats two-way et joueurs sans contrat pro. */
export function joueursGLeague(ligue: Ligue, equipeId: string): Joueur[] {
  return Object.values(ligue.joueurs).filter(
    (j) => !j.blessure && ((j.equipeId === equipeId && (j.gLeague || j.contrat?.type === 'twoWay')) || affilieA(ligue, j) === equipeId),
  );
}

function force(ligue: Ligue, equipeId: string): number {
  const reels = joueursGLeague(ligue, equipeId).map((j) => j.general);
  // Complétés par des joueurs de G-League (≈ 56-60) : niveau propre à chaque club.
  const base = 57 + (hacher('gl' + equipeId + ligue.saison) % 5) - 2;
  const tous = [...reels, ...Array(Math.max(0, 8 - reels.length)).fill(base)].sort((a, b) => b - a).slice(0, 8);
  return tous.reduce((s, x) => s + x, 0) / tous.length;
}

function jouer(ligue: Ligue, a: string, b: string, rng: Aleatoire): { sa: number; sb: number } {
  const ecart = (force(ligue, a) - force(ligue, b)) * 1.6 + 2; // a reçoit
  let marge = Math.round(rng.normale(ecart, 12));
  if (marge === 0) marge = rng.chance(0.5) ? 3 : -3;
  const total = Math.round(rng.normale(232, 16));
  const sa = Math.round((total + marge) / 2);
  const e = etatGLeague(ligue);
  // Stats des joueurs réels : selon leur note et leur temps de jeu.
  for (const [eq, score] of [
    [a, sa],
    [b, sa - marge],
  ] as [string, number][]) {
    const js = joueursGLeague(ligue, eq).sort((x, y) => y.general - x.general);
    js.forEach((j, i) => {
      const part = Math.max(0.06, 0.2 - i * 0.025) * Math.max(0.5, (j.general - 50) / 15) * Math.max(0.4, rng.normale(1, 0.25));
      const l = (e.stats[j.id] ??= { mj: 0, pts: 0, reb: 0, ast: 0, equipeId: eq });
      l.equipeId = eq;
      l.mj++;
      l.pts += Math.round(score * Math.min(0.32, part));
      const grand = j.poste === 'C' || j.poste === 'PF';
      l.reb += Math.max(0, Math.round(rng.normale(grand ? 8 : 4, 2)));
      l.ast += Math.max(0, Math.round(rng.normale(j.poste === 'PG' ? 6 : 2, 1.5)));
    });
  }
  return { sa, sb: sa - marge };
}

/** Chaque jour de saison régulière : environ un match tous les deux jours par équipe ; playoffs à la fin. */
export function journeeGLeague(ligue: Ligue): void {
  if (ligue.phase !== 'saison') return;
  const e = etatGLeague(ligue);
  const fin = dernierJourSaison(ligue);
  const rng = new Aleatoire((hacher(`gl-${ligue.saison}-${ligue.jour}`) ^ ligue.graine) >>> 0);
  if (ligue.jour < fin - 3 && ligue.jour % 2 === 0) {
    const ids = ligue.equipes.map((x) => x.id).sort(() => rng.suivant() - 0.5);
    for (let i = 0; i + 1 < ids.length; i += 2) {
      const r = jouer(ligue, ids[i], ids[i + 1], rng);
      const [g, p] = r.sa > r.sb ? [ids[i], ids[i + 1]] : [ids[i + 1], ids[i]];
      e.bilans[g].v++;
      e.bilans[p].d++;
    }
  }
  if (ligue.jour >= fin - 3 && !e.champion) playoffsGLeague(ligue, rng);
}

export function classementGLeague(ligue: Ligue): { equipeId: string; v: number; d: number }[] {
  const e = etatGLeague(ligue);
  return Object.entries(e.bilans)
    .map(([equipeId, b]) => ({ equipeId, ...b }))
    .sort((x, y) => y.v - x.v || x.d - y.d);
}

function playoffsGLeague(ligue: Ligue, rng: Aleatoire): void {
  const e = etatGLeague(ligue);
  let tableau = classementGLeague(ligue)
    .slice(0, 8)
    .map((l) => l.equipeId);
  tableau = [tableau[0], tableau[7], tableau[3], tableau[4], tableau[1], tableau[6], tableau[2], tableau[5]];
  const noms: Record<number, string> = { 8: 'Quarts de finale', 4: 'Demi-finales', 2: 'Finale' };
  e.playoffs = [];
  let finaliste = '';
  while (tableau.length > 1) {
    const suivants: string[] = [];
    for (let i = 0; i < tableau.length; i += 2) {
      const r = jouer(ligue, tableau[i], tableau[i + 1], rng);
      e.playoffs.push({ tour: noms[tableau.length], a: tableau[i], b: tableau[i + 1], ...r });
      suivants.push(r.sa > r.sb ? tableau[i] : tableau[i + 1]);
      if (tableau.length === 2) finaliste = r.sa > r.sb ? tableau[i + 1] : tableau[i];
    }
    tableau = suivants;
  }
  e.champion = tableau[0];
  const mvp = Object.entries(e.stats)
    .filter(([id, l]) => l.mj >= 10 && ligue.joueurs[id])
    .sort((x, y) => y[1].pts / y[1].mj - x[1].pts / x[1].mj)[0]?.[0];
  e.palmares = [...e.palmares, { saison: ligue.saison, champion: e.champion, finaliste, mvp: mvp ? ligue.joueurs[mvp].nom : undefined }].slice(-30);
  publier(ligue, {
    type: 'evenement',
    titre: `${LIGUE_DEV} : les ${nomAffilie(ligue, e.champion)} champions`,
    texte: `En finale, les ${nomAffilie(ligue, e.champion)} (affiliés aux ${ligue.equipes.find((x) => x.id === e.champion)?.nom}) battent les ${nomAffilie(ligue, finaliste)}.`,
    equipes: [e.champion],
    joueurs: [],
    importance: e.champion === ligue.equipeJoueur ? 2 : 1,
  });
}
