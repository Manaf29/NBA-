// Moyennes, pourcentages et leaders statistiques.

import type { StatsCumul } from './types';

export interface Moyennes {
  joueurId: string;
  equipeId: string;
  mj: number;
  tit: number;
  min: number;
  pts: number;
  reb: number;
  oreb: number;
  dreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  pf: number;
  pm: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  tsPct: number;
}

export function moyennes(s: StatsCumul): Moyennes {
  const n = Math.max(1, s.mj);
  return {
    joueurId: s.joueurId,
    equipeId: s.equipeId,
    mj: s.mj,
    tit: s.tit,
    min: s.sec / 60 / n,
    pts: s.pts / n,
    reb: (s.oreb + s.dreb) / n,
    oreb: s.oreb / n,
    dreb: s.dreb / n,
    ast: s.ast / n,
    stl: s.stl / n,
    blk: s.blk / n,
    tov: s.tov / n,
    pf: s.pf / n,
    pm: s.pm / n,
    fgm: s.fgm / n,
    fga: s.fga / n,
    tpm: s.tpm / n,
    tpa: s.tpa / n,
    ftm: s.ftm / n,
    fta: s.fta / n,
    fgPct: s.fga ? s.fgm / s.fga : 0,
    tpPct: s.tpa ? s.tpm / s.tpa : 0,
    ftPct: s.fta ? s.ftm / s.fta : 0,
    tsPct: s.fga + s.fta ? s.pts / (2 * (s.fga + 0.44 * s.fta)) : 0,
  };
}

export type CategorieLeader = 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'min' | 'fgPct' | 'tpPct' | 'ftPct' | 'tpm';

/** `total` : classement au cumul de la saison (ex. paniers à 3 pts inscrits), pas à la moyenne. */
export const CATEGORIES: { cle: CategorieLeader; nom: string; pourcentage?: boolean; total?: boolean }[] = [
  { cle: 'pts', nom: 'Points' },
  { cle: 'reb', nom: 'Rebonds' },
  { cle: 'ast', nom: 'Passes décisives' },
  { cle: 'stl', nom: 'Interceptions' },
  { cle: 'blk', nom: 'Contres' },
  { cle: 'tpm', nom: 'Paniers à 3 pts inscrits', total: true },
  { cle: 'fgPct', nom: '% aux tirs', pourcentage: true },
  { cle: 'tpPct', nom: '% à 3 pts', pourcentage: true },
  { cle: 'ftPct', nom: '% aux lancers francs', pourcentage: true },
  { cle: 'min', nom: 'Minutes' },
];

/**
 * Nombre minimum de matchs pour figurer dans les leaders : environ 80 % des matchs joués par équipe
 * (65 sur 82 en fin de saison, comme la règle NBA).
 */
export function minimumMatchs(matchsParEquipe: number): number {
  return Math.max(1, Math.ceil(matchsParEquipe * 0.79));
}

/** Minimums de tentatives (sur la saison, au prorata) pour les pourcentages. */
function eligible(m: Moyennes, cat: CategorieLeader, matchsParEquipe: number): boolean {
  const prorata = matchsParEquipe / 82;
  if (cat === 'fgPct') return m.fgm * m.mj >= 300 * prorata;
  if (cat === 'tpPct') return m.tpm * m.mj >= 82 * prorata;
  if (cat === 'ftPct') return m.ftm * m.mj >= 125 * prorata;
  return true;
}

export function leaders(stats: Record<string, StatsCumul>, cat: CategorieLeader, matchsParEquipe: number, n = 10): Moyennes[] {
  // Catégorie au total (3 pts inscrits) : tout le monde compte, on classe au cumul de la saison.
  if (CATEGORIES.find((c) => c.cle === cat)?.total)
    return Object.values(stats)
      .map(moyennes)
      .filter((m) => m.mj > 0)
      .sort((a, b) => totalSaison(b, cat) - totalSaison(a, cat) || b[cat] - a[cat])
      .slice(0, n);
  const min = minimumMatchs(matchsParEquipe);
  return Object.values(stats)
    .map(moyennes)
    .filter((m) => m.mj >= min && eligible(m, cat, matchsParEquipe))
    .sort((a, b) => b[cat] - a[cat])
    .slice(0, n);
}

/** Total sur la saison d'une stat moyenne (ex. 3 pts inscrits = moyenne × matchs joués). */
export function totalSaison(m: Moyennes, cat: CategorieLeader): number {
  return Math.round(m[cat] * m.mj);
}
