// Points marqués quart-temps par quart-temps pendant un match suivi en direct.
import type { ActionMatch } from './types';

/**
 * Points de chaque période jusqu'à l'action `idx` comprise. `null` : période pas encore commencée
 * (on ne dévoile jamais la suite du match).
 */
export function pointsParPeriode(actions: ActionMatch[], idx: number, periode: number): { dom: (number | null)[]; ext: (number | null)[] } {
  const total = Math.max(4, periode + 1);
  const dom: (number | null)[] = Array(total).fill(null);
  const ext: (number | null)[] = Array(total).fill(null);
  for (let p = 0; p <= periode; p++) dom[p] = ext[p] = 0;
  let avantDom = 0;
  let avantExt = 0;
  for (let i = 0; i <= idx && i < actions.length; i++) {
    const a = actions[i];
    dom[a.periode] = (dom[a.periode] ?? 0) + a.scoreDom - avantDom;
    ext[a.periode] = (ext[a.periode] ?? 0) + a.scoreExt - avantExt;
    avantDom = a.scoreDom;
    avantExt = a.scoreExt;
  }
  return { dom, ext };
}
