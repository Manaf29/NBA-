// Les grands moments de la saison annoncés en plein écran (façon jeux de sport) : le week-end All-Star,
// le début des playoffs, les Finales NBA. Chaque annonce n'apparaît qu'une fois par saison.

import { jourAllStar } from './allstar';
import type { Ligue } from './saison';

export type TypeAnnonce = 'allstar' | 'playoffs' | 'finales';

export interface Annonce {
  type: TypeAnnonce;
  cle: string;
}

const pasEncoreJoue = (l: Ligue, tour: number) => {
  const series = l.series.filter((s) => s.tour === tour);
  return series.length > 0 && series.every((s) => s.vHaut + s.vBas === 0);
};

/** L'annonce à montrer maintenant (pas encore vue), sinon null. */
export function annonceDue(l: Ligue): Annonce | null {
  const vues = new Set(l.annoncesVues ?? []);
  const due = (type: TypeAnnonce): Annonce | null => {
    const cle = `${type}-${l.saison}`;
    return vues.has(cle) ? null : { type, cle };
  };
  if (l.phase === 'saison' && l.jour === jourAllStar(l) && !l.allStar?.some((a) => a.saison === l.saison && (a.etape ?? 99) > 0)) return due('allstar');
  if (l.phase === 'playoffs') {
    if (pasEncoreJoue(l, 4)) return due('finales');
    if (pasEncoreJoue(l, 1)) return due('playoffs');
  }
  return null;
}

export function marquerAnnonce(l: Ligue, a: Annonce): void {
  const vues = (l.annoncesVues ??= []);
  if (!vues.includes(a.cle)) vues.push(a.cle);
  if (vues.length > 30) vues.splice(0, vues.length - 30);
}
