// Génération du calendrier de saison régulière (82 matchs, format NBA réel).
// - 4 matchs contre chacun des 4 adversaires de division (16)
// - 4 matchs contre 6 équipes de la conférence hors division, 3 contre les 4 autres (36)
// - 2 matchs contre chacune des 15 équipes de l'autre conférence (30)

import type { Aleatoire } from './rng';
import type { Equipe } from './types';

export interface MatchPrevu {
  id: string;
  jour: number;
  domicile: string;
  exterieur: string;
}

/** Liste des affiches (sans dates) avec domicile/extérieur équilibrés : 41 matchs à domicile chacun. */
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
    for (const div of parDiv)
      for (let i = 0; i < div.length; i++) for (let k = i + 1; k < div.length; k++) ajouter(div[i].id, div[k].id, 2, 2);
    // Hors division : grille circulante 5x5 entre chaque paire de divisions.
    // (j - i) mod 5 = 0 : 3 matchs, 2 chez la 1re division ; = 1 : 3 matchs, 2 chez la 2e ; sinon 4 matchs (2-2).
    const paires: [number, number][] = [[0, 1], [1, 2], [2, 0]];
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
 * Place les matchs sur ~170 jours : une équipe joue au plus une fois par jour,
 * rarement plus de deux jours de suite, et les équipes en retard sont prioritaires.
 */
export function genererCalendrier(equipes: Equipe[], rng: Aleatoire, jourDebut = 0): MatchPrevu[] {
  const restants = rng.melanger(genererAffiches(equipes));
  const total = restants.length;
  const joues: Record<string, number> = {};
  const dernierJour: Record<string, number> = {};
  const avantDernier: Record<string, number> = {};
  for (const e of equipes) {
    joues[e.id] = 0;
    dernierJour[e.id] = -10;
    avantDernier[e.id] = -10;
  }
  const nbJours = 170;
  const parMatchParJour = total / nbJours;
  const calendrier: MatchPrevu[] = [];
  let jour = 0;
  let compteur = 0;
  while (restants.length > 0) {
    const cible = Math.round(parMatchParJour * (0.65 + rng.suivant() * 0.7)) + (jour >= nbJours ? 15 : 0);
    const occupes = new Set<string>();
    const attendu = ((jour + 1) / nbJours) * 82;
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
