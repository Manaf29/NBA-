// Audiences TV (mode Commissaire) : chaque équipe a une note de popularité (marché, histoire, stars, résultats),
// chaque match a une audience. Les plus belles affiches passent sur les chaînes nationales (selon les lots des
// contrats TV), les autres sur les chaînes locales et le League Pass. Les audiences font vivre l'indicateur
// « audiences », la satisfaction des diffuseurs et, au bout du compte, les droits TV.

import { Aleatoire, hacher } from './rng';
import { dateDuJour, effectif, type Ligue, type Serie } from './saison';
import { salleDe } from './salles';
import { chainePlayoffs, chainesDuJour, enregistrerAudienceContrat, type Creneau } from './droitsTV';
import type { Siege } from './siege';
import type { ResultatMatch } from './types';

/** Popularité de départ (0-100) : taille du public, histoire, stars récentes. */
const POPULARITE_INITIALE: Record<string, number> = {
  LAL: 96,
  GSW: 92,
  NYK: 89,
  BOS: 88,
  CHI: 82,
  MIA: 79,
  PHI: 74,
  DAL: 74,
  MIL: 70,
  PHX: 69,
  SAS: 70,
  DEN: 68,
  CLE: 68,
  TOR: 67,
  HOU: 67,
  OKC: 66,
  LAC: 66,
  MIN: 64,
  BKN: 62,
  ATL: 62,
  DET: 60,
  IND: 60,
  MEM: 59,
  SAC: 58,
  ORL: 58,
  POR: 57,
  NOP: 55,
  CHA: 53,
  UTA: 52,
  WAS: 52,
  SEA: 72,
  LVG: 64,
};

/** Grandes rivalités : l'audience grimpe. */
const RIVALITES = [
  ['LAL', 'BOS'],
  ['LAL', 'GSW'],
  ['LAL', 'LAC'],
  ['BOS', 'NYK'],
  ['BOS', 'PHI'],
  ['NYK', 'BKN'],
  ['NYK', 'MIA'],
  ['CHI', 'DET'],
  ['GSW', 'CLE'],
  ['LAL', 'DEN'],
  ['OKC', 'SEA'],
  ['DAL', 'SAS'],
  ['DAL', 'HOU'],
  ['MIA', 'BOS'],
  ['MIL', 'BOS'],
];
export const estRivalite = (a: string, b: string) => RIVALITES.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export interface LigneAudience {
  matchs: number;
  total: number;
  nationaux: number;
  totalNationaux: number;
  meilleure: number;
}

export interface MatchAudience {
  id: string;
  saison: number;
  jour: number;
  phase: string;
  domicile: string;
  exterieur: string;
  audience: number;
  chaine: string;
  noel?: boolean;
}

export interface BilanAudiences {
  saison: number;
  moyenneNationale: number;
  moyenneGenerale: number;
  finales: number;
  matchsNationaux: number;
}

export interface EtatAudiences {
  /** popularité actuelle (0-100) */
  popularite: Record<string, number>;
  /** base de fans (évolue lentement, saison après saison) */
  base: Record<string, number>;
  /** popularité au coup d'envoi (pour la tendance) */
  debut: Record<string, number>;
  saison: number;
  parEquipe: Record<string, LigneAudience>;
  /** les plus grosses audiences de la saison */
  top: MatchAudience[];
  /** cumul de la saison */
  nationaux: { matchs: number; total: number };
  tous: { matchs: number; total: number };
  finales: { matchs: number; total: number };
  historique: BilanAudiences[];
  /** popularité en fin de saison, saison par saison */
  historiquePop: { saison: number; valeurs: Record<string, number> }[];
}

const ligneVide = (): LigneAudience => ({ matchs: 0, total: 0, nationaux: 0, totalNationaux: 0, meilleure: 0 });

export function audiencesDe(ligue: Ligue): EtatAudiences {
  const siege = ligue.siege as Siege;
  if (!siege.audiences) {
    const popularite: Record<string, number> = {};
    for (const e of ligue.equipes) popularite[e.id] = POPULARITE_INITIALE[e.id] ?? 50 + salleDe(ligue, e.id).marche * 4;
    siege.audiences = {
      popularite,
      base: { ...popularite },
      debut: { ...popularite },
      saison: ligue.saison,
      parEquipe: {},
      top: [],
      nationaux: { matchs: 0, total: 0 },
      tous: { matchs: 0, total: 0 },
      finales: { matchs: 0, total: 0 },
      historique: [],
      historiquePop: [],
    };
  }
  const a = siege.audiences;
  // Nouvelles équipes (expansion) : elles arrivent avec l'enthousiasme d'une ville neuve.
  for (const e of ligue.equipes)
    if (a.popularite[e.id] === undefined) {
      a.popularite[e.id] = POPULARITE_INITIALE[e.id] ?? 55;
      a.base[e.id] = a.popularite[e.id];
      a.debut[e.id] = a.popularite[e.id];
    }
  return a;
}

export const popularite = (ligue: Ligue, id: string) => audiencesDe(ligue).popularite[id] ?? 50;

const pctSaison = (ligue: Ligue, id: string) => {
  let v = 0;
  let d = 0;
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison' || (r.domicile !== id && r.exterieur !== id)) continue;
    const dom = r.domicile === id;
    if (r.scoreDom > r.scoreExt === dom) v++;
    else d++;
  }
  return { v, d, pct: v + d ? v / (v + d) : 0.5 };
};

function bilans(ligue: Ligue): Map<string, number> {
  const m = new Map<string, { v: number; d: number }>();
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    const a = m.get(r.domicile) ?? { v: 0, d: 0 };
    const b = m.get(r.exterieur) ?? { v: 0, d: 0 };
    if (r.scoreDom > r.scoreExt) {
      a.v++;
      b.d++;
    } else {
      a.d++;
      b.v++;
    }
    m.set(r.domicile, a);
    m.set(r.exterieur, b);
  }
  const pct = new Map<string, number>();
  // Un début de saison ne dit pas grand-chose : on part de 50 %.
  for (const [id, x] of m) pct.set(id, (x.v + 6) / (x.v + x.d + 12));
  return pct;
}

const stars = (ligue: Ligue, id: string, seuil = 86) => effectif(ligue, id).filter((j) => j.general >= seuil && !j.blessure).length;

/** Intérêt d'une affiche (avant le match) : sert à choisir les matchs diffusés nationalement. */
function interetAffiche(ligue: Ligue, dom: string, ext: string, pct: Map<string, number>): number {
  const p = audiencesDe(ligue).popularite;
  return (
    (p[dom] ?? 50) +
    (p[ext] ?? 50) +
    Math.min(5, stars(ligue, dom) + stars(ligue, ext)) * 6 +
    ((pct.get(dom) ?? 0.5) + (pct.get(ext) ?? 0.5) - 1) * 50 +
    (estRivalite(dom, ext) ? 12 : 0)
  );
}

const MULT_TOUR = [1, 1.7, 2.3, 3.4, 6];

function serieDe(ligue: Ligue, r: ResultatMatch): Serie | undefined {
  return ligue.series.find((s) => s.matchs.includes(r.id));
}

/** Audience (en millions de téléspectateurs) d'un match joué. */
function calculerAudience(
  ligue: Ligue,
  r: ResultatMatch,
  creneau: Creneau | null,
  pct: Map<string, number>,
  noel: boolean,
): { audience: number; attendu: number } {
  const p = audiencesDe(ligue).popularite;
  const siege = ligue.siege as Siege;
  const rng = new Aleatoire((hacher('audience' + r.id) ^ ligue.graine) >>> 0);
  const pd = p[r.domicile] ?? 50;
  const pe = p[r.exterieur] ?? 50;
  const indic = 0.85 + siege.indicateurs.audience / 333;
  const ecart = Math.abs(r.scoreDom - r.scoreExt);
  const suspense = r.quartsDom.length > 4 ? 1.12 : ecart <= 5 ? 1.07 : ecart >= 22 ? 0.84 : ecart >= 15 ? 0.93 : 1;
  if (!creneau) {
    // Chaînes locales + League Pass : le marché de l'équipe qui reçoit compte d'abord.
    const marche = salleDe(ligue, r.domicile).marche;
    const a = (0.05 + marche * 0.03 + (pd / 100) ** 2 * 0.22 + (pe / 100) ** 2 * 0.06) * indic * suspense * (1 + rng.normale(0, 0.08));
    return { audience: Math.max(0.03, a), attendu: 0 };
  }
  const moy = (pd + pe) / 2;
  let base = 0.9 * (moy / 65) ** 2.4;
  let phase = 1;
  if (r.phase === 'playin') phase = 1.5;
  if (r.phase === 'playoffs') {
    const s = serieDe(ligue, r);
    const tour = s?.tour ?? 1;
    phase = MULT_TOUR[tour];
    // En playoffs, tout le pays regarde : la popularité pèse moins.
    base = Math.sqrt(base) * 0.95;
    if (s) {
      const n = s.matchs.indexOf(r.id) + 1;
      const besoin = s.aGagner ?? 4;
      if (n === besoin * 2 - 1)
        phase *= 1.35; // match 7
      else if (Math.max(s.vHaut, s.vBas) >= besoin - 1 && n >= besoin) phase *= 1.1; // match couperet
    }
  }
  const etoiles = 1 + 0.05 * Math.min(5, stars(ligue, r.domicile, 88) + stars(ligue, r.exterieur, 88));
  const bilansF = 1 + ((pct.get(r.domicile) ?? 0.5) + (pct.get(r.exterieur) ?? 0.5) - 1) * 0.5;
  const rivalite = estRivalite(r.domicile, r.exterieur) ? 1.15 : 1;
  const fete = noel ? 2.3 : 1;
  const a = base * etoiles * bilansF * rivalite * suspense * creneau.portee * phase * fete * indic * (1 + rng.normale(0, 0.08));
  // Ce qu'attend le diffuseur pour un match « moyen » dans ce créneau.
  const attendu = 1.4 * creneau.portee * phase * fete;
  return { audience: Math.max(0.15, a), attendu };
}

function nouvelleSaison(ligue: Ligue, a: EtatAudiences) {
  if (a.saison === ligue.saison) return;
  a.saison = ligue.saison;
  a.parEquipe = {};
  a.top = [];
  a.nationaux = { matchs: 0, total: 0 };
  a.tous = { matchs: 0, total: 0 };
  a.finales = { matchs: 0, total: 0 };
  a.debut = { ...a.popularite };
}

/** Audiences des matchs du jour (appelé chaque jour en mode Commissaire). */
export function enregistrerAudiences(ligue: Ligue, resultats: ResultatMatch[]): void {
  if (!resultats.length) return;
  const a = audiencesDe(ligue);
  nouvelleSaison(ligue, a);
  const pct = bilans(ligue);
  const d = dateDuJour(ligue, resultats[0].jour);
  const noel = d.getUTCMonth() === 11 && d.getUTCDate() === 25;
  // Les chaînes nationales prennent les meilleures affiches du jour.
  const nationaux = new Map<string, Creneau>();
  const saison = resultats.filter((r) => r.phase === 'saison');
  if (saison.length) {
    const creneaux = chainesDuJour(ligue, d.getUTCDay(), noel);
    const tries = [...saison].sort((x, y) => interetAffiche(ligue, y.domicile, y.exterieur, pct) - interetAffiche(ligue, x.domicile, x.exterieur, pct));
    creneaux.forEach((c, i) => {
      if (tries[i]) nationaux.set(tries[i].id, c);
    });
  }
  for (const r of resultats) {
    if (r.phase === 'playoffs' || r.phase === 'playin') {
      const c = chainePlayoffs(ligue, r, serieDe(ligue, r));
      if (c) nationaux.set(r.id, c);
    }
  }
  for (const r of resultats) {
    if (r.phase !== 'saison' && r.phase !== 'playoffs' && r.phase !== 'playin') continue;
    const c = nationaux.get(r.id) ?? null;
    const { audience, attendu } = calculerAudience(ligue, r, c, pct, noel && !!c);
    const arrondi = Math.round(audience * 100) / 100;
    const stocke = ligue.resultats[r.id] ?? r;
    stocke.audience = arrondi;
    stocke.chaine = c?.chaine ?? 'Chaînes locales';
    r.audience = arrondi;
    r.chaine = stocke.chaine;
    if (c) {
      stocke.contratTV = c.contrat;
      r.contratTV = c.contrat;
      enregistrerAudienceContrat(ligue, c.contrat, audience, attendu);
      if (r.phase === 'saison') {
        a.nationaux.matchs++;
        a.nationaux.total += audience;
      }
    }
    a.tous.matchs++;
    a.tous.total += audience;
    const s = r.phase === 'playoffs' ? serieDe(ligue, r) : undefined;
    if (s?.tour === 4) {
      a.finales.matchs++;
      a.finales.total += audience;
    }
    for (const id of [r.domicile, r.exterieur]) {
      const l = (a.parEquipe[id] ??= ligneVide());
      l.matchs++;
      l.total += audience;
      if (c) {
        l.nationaux++;
        l.totalNationaux += audience;
      }
      l.meilleure = Math.max(l.meilleure, arrondi);
    }
    if (a.top.length < 25 || arrondi > a.top[a.top.length - 1].audience) {
      a.top.push({
        id: r.id,
        saison: ligue.saison,
        jour: r.jour,
        phase: r.phase,
        domicile: r.domicile,
        exterieur: r.exterieur,
        audience: arrondi,
        chaine: stocke.chaine,
        noel: noel || undefined,
      });
      a.top.sort((x, y) => y.audience - x.audience);
      a.top.splice(25);
    }
  }
}

/** Chaque semaine : la popularité suit les résultats, les stars et la base de fans. */
export function semaineAudiences(ligue: Ligue): void {
  const a = audiencesDe(ligue);
  if (ligue.phase !== 'saison' && ligue.phase !== 'playoffs' && ligue.phase !== 'playin') return;
  for (const e of ligue.equipes) {
    const { pct, v, d } = pctSaison(ligue, e.id);
    const poids = Math.min(1, (v + d) / 25);
    const cible = (a.base[e.id] ?? 55) + (pct - 0.5) * 36 * poids + Math.min(4, stars(ligue, e.id)) * 2.2 - 3;
    a.popularite[e.id] = Math.max(15, Math.min(99, a.popularite[e.id] + (cible - a.popularite[e.id]) * 0.05));
  }
}

/** Fin de saison : titres, playoffs, et la base de fans qui se construit lentement. */
export function finSaisonAudiences(ligue: Ligue): BilanAudiences | null {
  const a = audiencesDe(ligue);
  if (a.historique.some((h) => h.saison === ligue.saison)) return null;
  const finale = ligue.series.find((s) => s.tour === 4);
  for (const s of ligue.series) {
    for (const id of [s.haut, s.bas]) {
      const bonus = s.vainqueur === id ? [0, 0.6, 1, 1.8, 6][s.tour] : [0, 0.4, 0.6, 1, 3][s.tour];
      a.popularite[id] = Math.min(99, (a.popularite[id] ?? 50) + bonus);
    }
  }
  if (finale?.vainqueur) a.base[finale.vainqueur] = Math.min(99, (a.base[finale.vainqueur] ?? 55) + 2.5);
  for (const e of ligue.equipes) {
    const b = a.base[e.id] ?? 55;
    a.base[e.id] = Math.max(30, Math.min(99, b + (a.popularite[e.id] - b) * 0.15));
  }
  const bilan: BilanAudiences = {
    saison: ligue.saison,
    moyenneNationale: a.nationaux.matchs ? a.nationaux.total / a.nationaux.matchs : 0,
    moyenneGenerale: a.tous.matchs ? a.tous.total / a.tous.matchs : 0,
    finales: a.finales.matchs ? a.finales.total / a.finales.matchs : 0,
    matchsNationaux: a.nationaux.matchs,
  };
  a.historique.push(bilan);
  a.historiquePop.push({ saison: ligue.saison, valeurs: Object.fromEntries(Object.entries(a.popularite).map(([k, v]) => [k, Math.round(v)])) });
  if (a.historiquePop.length > 30) a.historiquePop.shift();
  return bilan;
}

/** Moyenne nationale de la saison en cours (millions). */
export function moyenneNationale(ligue: Ligue): number {
  const a = ligue.siege?.audiences;
  if (!a || a.saison !== ligue.saison || a.nationaux.matchs < 10) return 1.5;
  return a.nationaux.total / a.nationaux.matchs;
}

export const millions = (x: number) => `${x.toFixed(x >= 10 ? 1 : 2).replace('.', ',')} M`;

/** Lignes du rapport de la semaine : les audiences des 7 derniers jours. */
export function lignesAudiencesSemaine(ligue: Ligue): string[] {
  const depuis = ligue.jour - 7;
  const semaine = Object.values(ligue.resultats).filter((r) => r.jour > depuis && r.jour <= ligue.jour && r.audience !== undefined);
  if (!semaine.length) return [];
  const nom = (id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;
  const nat = semaine.filter((r) => r.contratTV);
  const top = [...semaine].sort((x, y) => (y.audience ?? 0) - (x.audience ?? 0)).slice(0, 5);
  const lignes = top.map((r) => `📺 ${nom(r.exterieur)} @ ${nom(r.domicile)} (${r.chaine}) : ${millions(r.audience!)} de téléspectateurs.`);
  if (nat.length) {
    const moy = nat.reduce((s, r) => s + (r.audience ?? 0), 0) / nat.length;
    lignes.push(`Moyenne des ${nat.length} matchs nationaux : ${millions(moy)} (saison : ${millions(moyenneNationale(ligue))}).`);
  }
  const flop = [...nat].sort((x, y) => (x.audience ?? 0) - (y.audience ?? 0))[0];
  if (flop && nat.length >= 4) lignes.push(`Plus faible audience nationale : ${nom(flop.exterieur)} @ ${nom(flop.domicile)} (${millions(flop.audience!)}).`);
  return lignes;
}
