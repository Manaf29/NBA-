// Classements de saison régulière et départage des égalités.

import type { Conference, Equipe, ResultatMatch } from './types';

export interface LigneClassement {
  equipeId: string;
  v: number;
  d: number;
  pct: number;
  ecart: number; // matchs de retard sur le 1er de la conférence
  domV: number;
  domD: number;
  extV: number;
  extD: number;
  confV: number;
  confD: number;
  divV: number;
  divD: number;
  ptsPour: number;
  ptsContre: number;
  derniers10: string; // ex. "7-3"
  serie: string; // ex. "V4" ou "D2"
  rang: number;
}

interface Cumul extends Omit<LigneClassement, 'pct' | 'ecart' | 'derniers10' | 'serie' | 'rang'> {
  historique: boolean[];
  face: Record<string, { v: number; d: number }>;
}

export function calculerCumuls(equipes: Equipe[], resultats: ResultatMatch[]): Record<string, Cumul> {
  const parId: Record<string, Equipe> = Object.fromEntries(equipes.map((e) => [e.id, e]));
  const c: Record<string, Cumul> = {};
  for (const e of equipes) {
    c[e.id] = {
      equipeId: e.id, v: 0, d: 0, domV: 0, domD: 0, extV: 0, extD: 0, confV: 0, confD: 0, divV: 0, divD: 0,
      ptsPour: 0, ptsContre: 0, historique: [], face: {},
    };
  }
  const tries = [...resultats].filter((r) => r.phase === 'saison').sort((a, b) => a.jour - b.jour);
  for (const r of tries) {
    const dom = c[r.domicile];
    const ext = c[r.exterieur];
    if (!dom || !ext) continue;
    const domGagne = r.scoreDom > r.scoreExt;
    const memeConf = parId[r.domicile].conference === parId[r.exterieur].conference;
    const memeDiv = parId[r.domicile].division === parId[r.exterieur].division;
    const maj = (x: Cumul, gagne: boolean, adv: string, domicile: boolean, pour: number, contre: number) => {
      if (gagne) x.v++;
      else x.d++;
      if (domicile) gagne ? x.domV++ : x.domD++;
      else gagne ? x.extV++ : x.extD++;
      if (memeConf) gagne ? x.confV++ : x.confD++;
      if (memeDiv) gagne ? x.divV++ : x.divD++;
      x.ptsPour += pour;
      x.ptsContre += contre;
      x.historique.push(gagne);
      const f = (x.face[adv] ??= { v: 0, d: 0 });
      gagne ? f.v++ : f.d++;
    };
    maj(dom, domGagne, r.exterieur, true, r.scoreDom, r.scoreExt);
    maj(ext, !domGagne, r.domicile, false, r.scoreExt, r.scoreDom);
  }
  return c;
}

const pct = (v: number, d: number) => (v + d === 0 ? 0 : v / (v + d));

/**
 * Départage (simplifié des règles NBA) :
 * 1) pourcentage de victoires ; 2) confrontations directes entre les équipes à égalité ;
 * 3) bilan en conférence ; 4) différence de points.
 */
function trier(ids: string[], c: Record<string, Cumul>): string[] {
  const groupes = new Map<number, string[]>();
  for (const id of ids) {
    const p = Math.round(pct(c[id].v, c[id].d) * 1e6);
    groupes.set(p, [...(groupes.get(p) ?? []), id]);
  }
  const cles = [...groupes.keys()].sort((a, b) => b - a);
  const resultat: string[] = [];
  for (const k of cles) {
    const g = groupes.get(k)!;
    if (g.length === 1) {
      resultat.push(g[0]);
      continue;
    }
    const face = (id: string) => {
      let v = 0;
      let d = 0;
      for (const autre of g) if (autre !== id) {
        v += c[id].face[autre]?.v ?? 0;
        d += c[id].face[autre]?.d ?? 0;
      }
      return pct(v, d);
    };
    resultat.push(
      ...[...g].sort(
        (a, b) =>
          face(b) - face(a) ||
          pct(c[b].confV, c[b].confD) - pct(c[a].confV, c[a].confD) ||
          c[b].ptsPour - c[b].ptsContre - (c[a].ptsPour - c[a].ptsContre) ||
          a.localeCompare(b),
      ),
    );
  }
  return resultat;
}

function versLigne(x: Cumul, tete: Cumul, rang: number): LigneClassement {
  const h = x.historique;
  const dix = h.slice(-10);
  let serie = '';
  if (h.length) {
    const dernier = h[h.length - 1];
    let n = 0;
    for (let i = h.length - 1; i >= 0 && h[i] === dernier; i--) n++;
    serie = (dernier ? 'V' : 'D') + n;
  }
  const { historique: _h, face: _f, ...reste } = x;
  return {
    ...reste,
    pct: pct(x.v, x.d),
    ecart: (tete.v - x.v + (x.d - tete.d)) / 2,
    derniers10: `${dix.filter(Boolean).length}-${dix.filter((g) => !g).length}`,
    serie,
    rang,
  };
}

export function classementConference(equipes: Equipe[], resultats: ResultatMatch[], conf: Conference): LigneClassement[] {
  const c = calculerCumuls(equipes, resultats);
  const ids = trier(equipes.filter((e) => e.conference === conf).map((e) => e.id), c);
  return ids.map((id, i) => versLigne(c[id], c[ids[0]], i + 1));
}

export function classementDivision(equipes: Equipe[], resultats: ResultatMatch[], division: string): LigneClassement[] {
  const c = calculerCumuls(equipes, resultats);
  const ids = trier(equipes.filter((e) => e.division === division).map((e) => e.id), c);
  return ids.map((id, i) => versLigne(c[id], c[ids[0]], i + 1));
}

export function classementLigue(equipes: Equipe[], resultats: ResultatMatch[]): LigneClassement[] {
  const c = calculerCumuls(equipes, resultats);
  const ids = trier(equipes.map((e) => e.id), c);
  return ids.map((id, i) => versLigne(c[id], c[ids[0]], i + 1));
}
