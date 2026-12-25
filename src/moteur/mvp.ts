// La course au MVP : les critères du vote de fin de saison. Le MVP ladder part des mêmes critères, mais c'est l'avis
// d'un seul journaliste (voir recompenses.ts) : il peut se tromper, sans s'éloigner trop. Stats de la saison et bilan de l'équipe, jamais la note générale.

import type { Moyennes } from './stats';

export type MoyennesMvp = Pick<Moyennes, 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'tov' | 'tsPct' | 'min'>;

/** Production par match, pour les votes. */
export function production(m: Omit<MoyennesMvp, 'min'>): number {
  const efficacite = (m.tsPct - 0.575) * m.pts * 1.5;
  // Un point marqué pèse plus qu'une passe décisive (1,2 contre 1), comme pour les votants réels.
  return 1.2 * m.pts + 0.9 * m.reb + m.ast + 2 * m.stl + 1.6 * m.blk - 1.6 * m.tov + efficacite;
}

/** Bonus de « saison historique » : moyennes rarissimes dans une équipe du haut. */
function historique(m: MoyennesMvp, rangConf: number): number {
  let h = 0;
  if (m.pts >= 25 && m.reb >= 10 && m.ast >= 10)
    h = 0.22; // triple-double de moyenne
  else if (m.pts >= 33 && (m.reb >= 9 || m.ast >= 9)) h = 0.18;
  else if (m.pts >= 30 && m.reb + m.ast >= 18) h = 0.12;
  else if (m.pts >= 35) h = 0.1;
  return rangConf <= 4 ? h : rangConf <= 6 ? h / 2 : 0;
}

/**
 * La performance individuelle d'abord ; le bilan compte (une équipe du haut, un vrai leader), sans écraser les stats :
 * un joueur à 32 points dans une équipe 5e reste dans la course face à un 23 points du leader.
 */
export function facteurEquipeMvp(pct: number, rangConf: number): number {
  return (0.8 + 0.4 * pct) * (rangConf <= 6 ? 1 : rangConf <= 10 ? 0.88 : 0.7);
}

/** Les points pèsent un peu plus pour le MVP : à bilans proches, un joueur à 30 pts passe devant un joueur à 22 pts. */
export function scoreMvp(m: MoyennesMvp, pct: number, rangConf: number): number {
  return Math.pow(Math.max(0, production(m) + 0.3 * m.pts), 1.5) * facteurEquipeMvp(pct, rangConf) * Math.min(1, m.min / 30) * (1 + historique(m, rangConf));
}
