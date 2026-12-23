// Calcul des notes (sur 99) à partir des stats réelles des dernières saisons.
// Principe : on ramène les stats sur 36 minutes, on les « rétrécit » vers un niveau de remplaçant
// quand le joueur a peu joué (petit échantillon), puis chaque attribut est une formule lisible.

import { bruitDepuisGraine, bruitStable } from './rng';
import type { Attributs, CleAttribut, JoueurSource, Poste, StatsReference, Tendances } from './types';

const borne = (x: number, min = 25, max = 99) => Math.max(min, Math.min(max, Math.round(x)));

export const ATTRIBUTS: { cle: CleAttribut; nom: string; groupe: string }[] = [
  { cle: 'tir3', nom: 'Tir à 3 pts', groupe: 'Attaque' },
  { cle: 'miDistance', nom: 'Mi-distance', groupe: 'Attaque' },
  { cle: 'finition', nom: 'Finition au cercle', groupe: 'Attaque' },
  { cle: 'lancerFranc', nom: 'Lancers francs', groupe: 'Attaque' },
  { cle: 'passe', nom: 'Passe', groupe: 'Attaque' },
  { cle: 'dribble', nom: 'Dribble', groupe: 'Attaque' },
  { cle: 'defExt', nom: 'Défense extérieure', groupe: 'Défense' },
  { cle: 'defInt', nom: 'Défense intérieure', groupe: 'Défense' },
  { cle: 'interception', nom: 'Interception', groupe: 'Défense' },
  { cle: 'contre', nom: 'Contre', groupe: 'Défense' },
  { cle: 'rebond', nom: 'Rebond', groupe: 'Défense' },
  { cle: 'vitesse', nom: 'Vitesse', groupe: 'Physique' },
  { cle: 'detente', nom: 'Détente', groupe: 'Physique' },
  { cle: 'force', nom: 'Force', groupe: 'Physique' },
  { cle: 'endurance', nom: 'Endurance', groupe: 'Physique' },
  { cle: 'qi', nom: 'QI basket', groupe: 'Mental' },
  { cle: 'sangFroid', nom: 'Sang-froid', groupe: 'Mental' },
  { cle: 'regularite', nom: 'Régularité', groupe: 'Mental' },
  { cle: 'leadership', nom: 'Leadership', groupe: 'Mental' },
  { cle: 'ethique', nom: 'Éthique de travail', groupe: 'Mental' },
];

const estArriere = (p: Poste) => p === 'PG' || p === 'SG';
const estInterieur = (p: Poste) => p === 'PF' || p === 'C';

/** Niveau « remplaçant » sur 36 min, vers lequel on tire les petits échantillons. */
const REMPLACANT = { pts: 13, reb: 6, pas: 2.6, int: 0.9, ctr: 0.6, bp: 1.7 };
const MINUTES_PRIOR = 10;

interface Profil36 {
  pts: number;
  reb: number;
  pas: number;
  int: number;
  ctr: number;
  bp: number;
  fga: number;
  tpa: number;
  fta: number;
  pct2: number;
  pct3: number;
  lf: number;
  ts: number;
}

/** Estimation des tirs tentés : pts = 2*FGM + 3PM + LFM, avec LFA ≈ 0,27 * FGA. */
export function profil36(s: StatsReference): Profil36 {
  const min = Math.max(s.min, 1);
  const shr = (val: number, base: number) => ((val / min) * 36 * min + base * MINUTES_PRIOR) / (min + MINUTES_PRIOR);
  const fgp = Math.max(s.fg, 30) / 100;
  const lf = Math.max(s.lf, 30) / 100;
  const ratioLF = 0.27;
  const fga = Math.max(0.5, (s.pts - s.tirs3) / (2 * fgp + ratioLF * lf));
  const tpa = s.pct3 > 0 ? s.tirs3 / (s.pct3 / 100) : 0;
  const fgm = fga * fgp;
  const fg2m = Math.max(0, fgm - s.tirs3);
  const fg2a = Math.max(0.3, fga - tpa);
  const fta = fga * ratioLF;
  const ts = s.pts / (2 * (fga + 0.44 * fta));
  const par36 = 36 / min;
  return {
    pts: shr(s.pts, REMPLACANT.pts),
    reb: shr(s.reb, REMPLACANT.reb),
    pas: shr(s.pas, REMPLACANT.pas),
    int: shr(s.int, REMPLACANT.int),
    ctr: shr(s.ctr, REMPLACANT.ctr),
    bp: shr(s.bp, REMPLACANT.bp),
    fga: fga * par36,
    tpa: tpa * par36,
    fta: fta * par36,
    pct2: Math.min(0.75, fg2m / fg2a),
    pct3: s.pct3 / 100,
    lf,
    ts,
  };
}

export function calculerAttributs(j: JoueurSource): Attributs {
  const s = j.stats;
  const p = profil36(s);
  const star = j.profil?.includes('star') ? 1 : 0;
  const def = j.profil?.includes('defenseur') ? 1 : 0;
  const age = j.age;
  const declin = Math.max(0, age - 30);
  const n = (sel: string, amp: number) => (j.graine !== undefined ? bruitDepuisGraine(j.graine, sel) : bruitStable(j.id, sel)) * amp;
  const posteBonus = { PG: 8, SG: 6, SF: 2, PF: -2, C: -6 }[j.poste];

  // Tir à 3 pts : % rétréci selon le volume total estimé (70 matchs), plus un bonus de volume.
  const tpaSaison = ((p.tpa * s.min) / 36) * 70;
  const p3 = (tpaSaison * p.pct3 + 150 * 0.3) / (tpaSaison + 150);
  let tir3 = 75 + (p3 - 0.355) * 330 + (p.tpa - 5) * 1.1;
  if (p.tpa < 1.2) tir3 = Math.min(tir3, 30 + p.tpa * 15);

  const lancerFranc = 25 + (p.lf * 100 - 40) * 1.25;
  const finition = 47 + (p.pct2 - 0.5) * 120 + (p.pts - 14) * 1.1 + (estInterieur(j.poste) && j.taille >= 206 ? 5 : 0) + n('fin', 3);
  const miDistance = 44 + (p.lf - 0.72) * 85 + (p.pts - 14) * 1.25 + (p.ts - 0.56) * 40 + n('mid', 3);
  const ratioPB = p.pas / Math.max(0.6, p.bp);
  const passe = 32 + p.pas * 5 + (ratioPB - 1.6) * 3 + n('pas', 2);
  const dribble = 30 + p.pas * 2.4 + p.pts * 1.15 + posteBonus - Math.max(0, p.bp - 3.2) * 3 + n('dri', 3);

  const interception = 25 + p.int * 27 + n('int', 2);
  const contre = 22 + p.ctr * 21 + n('ctr', 2);
  const rebond = 15 + p.reb * 4.8 + n('reb', 2);
  const defExt = 44 + p.int * 9 + (estInterieur(j.poste) ? -6 : 4) + def * 16 - declin * 1.2 + n('dex', 4);
  const defInt = 28 + p.ctr * 11 + p.reb * 1.4 + (j.taille - 200) * 0.6 + def * 12 - declin * 0.6 + n('din', 3);

  const vitesse = { PG: 80, SG: 76, SF: 70, PF: 62, C: 55 }[j.poste] - Math.max(0, age - 28) * 1.8 + p.int * 3 + n('vit', 5);
  const detente = 58 + p.ctr * 7 + (estArriere(j.poste) ? 0 : 3) - Math.max(0, age - 27) * 1.6 + n('det', 8);
  const force = 22 + (j.taille - 180) * 1.15 + p.reb * 1.3 + n('for', 4);
  const endurance = 36 + s.min * 1.35 - Math.max(0, age - 32) * 2 + n('end', 3);

  const experience = Math.min(15, Math.max(0, age - 20) * 1.3);
  const qi = 42 + experience + (ratioPB - 1.5) * 3 + (p.ts - 0.56) * 70 + s.min * 0.35 + star * 4 + n('qi', 4);
  const sangFroid = 42 + (p.lf - 0.72) * 60 + (p.pts - 14) * 0.9 + (age >= 26 && age <= 35 ? 5 : 0) + star * 10 + n('sf', 5);
  const regularite = 45 + s.min * 0.8 + (age >= 25 && age <= 33 ? 6 : 0) + n('reg', 7);
  const leadership = 25 + Math.min(30, Math.max(0, age - 21) * 2.5) + star * 15 + s.min * 0.4 + n('lead', 6);
  const ethique = 62 + n('eth', 22) + (age < 24 ? 4 : 0);

  const attributs: Attributs = {
    tir3: borne(tir3),
    miDistance: borne(miDistance),
    finition: borne(finition),
    lancerFranc: borne(lancerFranc, 25, 97),
    passe: borne(passe),
    dribble: borne(dribble),
    defExt: borne(defExt),
    defInt: borne(defInt),
    interception: borne(interception),
    contre: borne(contre),
    rebond: borne(rebond),
    vitesse: borne(vitesse),
    detente: borne(detente),
    force: borne(force),
    endurance: borne(endurance),
    qi: borne(qi),
    sangFroid: borne(sangFroid),
    regularite: borne(regularite),
    leadership: borne(leadership),
    ethique: borne(ethique),
  };
  return { ...attributs, ...(j.ajustements ?? {}) };
}

/** Poids de chaque attribut dans la note générale, selon le poste. */
const POIDS: Record<Poste, Partial<Record<CleAttribut, number>>> = {
  PG: {
    tir3: 12,
    miDistance: 8,
    finition: 8,
    lancerFranc: 3,
    passe: 15,
    dribble: 14,
    defExt: 9,
    interception: 5,
    rebond: 2,
    vitesse: 8,
    qi: 10,
    sangFroid: 4,
    defInt: 1,
    contre: 1,
  },
  SG: {
    tir3: 14,
    miDistance: 10,
    finition: 10,
    lancerFranc: 3,
    passe: 8,
    dribble: 12,
    defExt: 11,
    interception: 5,
    rebond: 3,
    vitesse: 7,
    qi: 9,
    sangFroid: 5,
    defInt: 2,
    contre: 1,
  },
  SF: {
    tir3: 11,
    miDistance: 9,
    finition: 11,
    lancerFranc: 2,
    passe: 7,
    dribble: 9,
    defExt: 11,
    defInt: 5,
    interception: 5,
    contre: 3,
    rebond: 6,
    vitesse: 5,
    detente: 3,
    force: 3,
    qi: 8,
    sangFroid: 2,
  },
  PF: {
    tir3: 7,
    miDistance: 7,
    finition: 14,
    lancerFranc: 2,
    passe: 6,
    dribble: 6,
    defExt: 6,
    defInt: 11,
    interception: 4,
    contre: 7,
    rebond: 11,
    detente: 4,
    force: 5,
    qi: 8,
    vitesse: 2,
  },
  C: {
    tir3: 3,
    miDistance: 5,
    finition: 16,
    lancerFranc: 2,
    passe: 6,
    dribble: 3,
    defExt: 3,
    defInt: 16,
    interception: 3,
    contre: 12,
    rebond: 16,
    force: 7,
    detente: 2,
    qi: 6,
  },
};

export function noteBrute(poste: Poste, a: Attributs): number {
  const poids = POIDS[poste];
  let total = 0;
  let somme = 0;
  for (const [cle, w] of Object.entries(poids) as [CleAttribut, number][]) {
    total += a[cle] * w;
    somme += w;
  }
  return total / somme + DECALAGE_POSTE[poste];
}

/** Recentrage par poste : sans lui, les meneurs (passe, dribble) seraient avantagés d'office. */
const DECALAGE_POSTE: Record<Poste, number> = { PG: -4.7, SG: -1.4, SF: 1.8, PF: 4.3, C: 0 };

/**
 * Score de production sur 36 min (proche d'un PER simplifié) : ce que le joueur apporte vraiment.
 */
export function production(j: JoueurSource): number {
  const p = profil36(j.stats);
  const fgm = p.fga * (j.stats.fg / 100);
  const ratesLF = p.fta * (1 - p.lf);
  return p.pts + p.reb * 0.9 + p.pas * 1.4 + p.int * 2 + p.ctr * 1.6 - p.bp * 1.6 - (p.fga - fgm) * 0.6 - ratesLF * 0.4;
}

/**
 * Note « brute » : moitié attributs pondérés selon le poste, moitié production réelle,
 * plus un terme de « confiance du coach » (minutes jouées). Sert de base au classement des joueurs.
 */
export function noteBruteGenerale(j: JoueurSource, a: Attributs): number {
  const noteAttributs = ETALON.a + ETALON.b * noteBrute(j.poste, a);
  const noteProduction = ETALON.prodA + ETALON.prodB * production(j);
  const minutes = (j.stats.min - 24) * ETALON.minutes;
  const star = j.profil?.includes('star') ? 1.5 : 0;
  const brute = 0.45 * noteAttributs + 0.55 * noteProduction + minutes + star;
  return Math.max(35, Math.min(99, ETALON.centre + (brute - ETALON.pivot) * ETALON.etirement));
}

/** Étalonnage linéaire de la note brute (ajusté sur les effectifs réels). */
export const ETALON = { a: -32, b: 1.62, prodA: 40, prodB: 1.15, minutes: 0.35, pivot: 66, centre: 68, etirement: 1.25 };

/**
 * Échelle d'affichage des notes, voulue par Manaf (proche des jeux de basket connus) :
 * superstars 90-99, All-Stars 85-90, titulaires 78-85, rotation 72-78, fin de banc 65-72.
 * Points d'appui (note brute → note finale), interpolés linéairement.
 */
const ECHELLE: [number, number][] = [
  [35, 55],
  [45, 61],
  [55, 66],
  [62, 71],
  [70, 77],
  [78, 83],
  [85, 88],
  [90, 92],
  [99, 99],
];

export function echelle(x: number): number {
  if (x <= ECHELLE[0][0]) return ECHELLE[0][1];
  for (let i = 1; i < ECHELLE.length; i++) {
    const [x1, y1] = ECHELLE[i];
    if (x <= x1) {
      const [x0, y0] = ECHELLE[i - 1];
      return y0 + ((x - x0) * (y1 - y0)) / (x1 - x0);
    }
  }
  return 99;
}

/**
 * Note attendue d'un rookie selon son rang de draft : un n°1 arrive vers 80-82,
 * un choix de loterie dans les 70, une fin de premier tour vers 65-68, un second tour dans les 60.
 */
export function noteDraft(choix: number | undefined): number {
  if (!choix) return 60;
  const appuis: [number, number][] = [
    [1, 82],
    [2, 81],
    [3, 80],
    [5, 78],
    [10, 74],
    [14, 72],
    [20, 69],
    [30, 66],
    [45, 63],
    [60, 61],
  ];
  for (let i = 1; i < appuis.length; i++) {
    const [x1, y1] = appuis[i];
    if (choix <= x1) {
      const [x0, y0] = appuis[i - 1];
      return y0 + ((choix - x0) * (y1 - y0)) / (x1 - x0);
    }
  }
  return 61;
}

/**
 * Note générale finale. Pour un rookie, sa première saison ne suffit pas à le juger :
 * on mélange ses stats avec ce qu'on attend de son rang de draft (3/4 draft, 1/4 stats),
 * sauf s'il fait déjà mieux que ça sur le terrain.
 */
export function calculerGeneral(j: JoueurSource, a: Attributs): number {
  let n = echelle(noteBruteGenerale(j, a));
  if (j.rookie) n = Math.max(n, 0.75 * noteDraft(j.draft?.choix) + 0.25 * n);
  return borne(n, 40, 99);
}

const CROISSANCE: Record<number, number> = { 18: 20, 19: 18, 20: 15, 21: 12, 22: 9, 23: 6, 24: 4, 25: 2 };

export function calculerPotentiel(j: JoueurSource, general: number, a: Attributs): number {
  const base = CROISSANCE[j.age] ?? (j.age < 18 ? 22 : 0);
  if (base === 0) return general;
  const bonus = (a.ethique - 62) / 8 + (j.graine !== undefined ? bruitDepuisGraine(j.graine, 'pot') : bruitStable(j.id, 'pot')) * 4;
  // Le potentiel garde la hiérarchie de l'ancienne échelle (marge de progression selon l'âge et le travail)…
  const ancien = echelle(noteBruteGenerale(j, a) + base + bonus);
  // …mais un jeune reste au-dessus de sa note actuelle.
  return borne(Math.max(general, ancien, general + base * 0.35 + bonus * 0.5), 40, 99);
}

export function calculerTendances(j: JoueurSource): Tendances {
  const p = profil36(j.stats);
  const usage = p.fga + 0.44 * p.fta + p.bp;
  const part3 = p.fga > 0 ? Math.min(0.75, p.tpa / p.fga) : 0;
  const a = j.poste;
  // Part des tirs à 2 pts pris au cercle : les intérieurs et les joueurs efficaces à 2 pts y vont plus.
  const partCercle = Math.max(0.3, Math.min(0.92, 0.45 + (p.pct2 - 0.52) * 1.6 + (estInterieur(a) ? 0.18 : 0) - (p.lf - 0.78) * 0.5));
  const tauxLF = 0.2 + (p.pct2 - 0.5) * 0.5 + (j.stats.pts / Math.max(j.stats.min, 1)) * 0.25;
  return { usage, part3, partCercle, tauxLF: Math.max(0.12, Math.min(0.5, tauxLF)), creation: p.pas };
}

/** Les attributs qui pèsent le plus dans la note générale à ce poste (du plus important au moins important). */
export function attributsCles(poste: Poste, n = 5): CleAttribut[] {
  return (Object.entries(POIDS[poste]) as [CleAttribut, number][])
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([c]) => c);
}

/** Poids (en %) de chaque attribut dans la note générale à ce poste. */
export function poidsAttribut(poste: Poste, cle: CleAttribut): number {
  const p = POIDS[poste];
  const somme = Object.values(p).reduce((a, b) => a + (b ?? 0), 0);
  return Math.round(((p[cle] ?? 0) / somme) * 100);
}

/**
 * Note d'une équipe : tout l'effectif compte, les meilleurs plus que le banc
 * (1er ×1,6, 2e ×1,3, 3e-5e ×1, 6e-8e ×0,6, 9e-10e ×0,35, les autres ×0,15),
 * puis étirée pour que l'écart entre les équipes se voie (une équipe moyenne vers 78).
 */
export function noteEquipe(generaux: number[]): number {
  const tries = [...generaux].sort((a, b) => b - a);
  let total = 0;
  let poids = 0;
  tries.forEach((g, i) => {
    const w = i === 0 ? 1.6 : i === 1 ? 1.3 : i < 5 ? 1 : i < 8 ? 0.6 : i < 10 ? 0.35 : 0.15;
    total += g * w;
    poids += w;
  });
  if (!poids) return 0;
  return Math.max(40, Math.min(99, 78 + (total / poids - 77.5) * 2));
}

/**
 * Part de tirs à 3 pts attendue d'après la note à 3 pts et le poste : un arrière ou un ailier à 76 en prend
 * environ 37 %, un pivot beaucoup moins. Sert à garder des habitudes de tir cohérentes avec les notes.
 */
export function part3Attendue(tir3: number, poste: Poste): number {
  const exterieur = Math.max(0.02, Math.min(0.55, ((tir3 - 50) / 35) * 0.5));
  return exterieur * (poste === 'C' ? 0.55 : poste === 'PF' ? 0.8 : 1);
}

/**
 * Habitudes de tir recalées sur les notes : on garde le style du joueur, mais jamais moins de la moitié de ce
 * que sa note à 3 pts laisse attendre (un shooteur ne peut pas ignorer complètement la ligne à 3 pts).
 */
export function recalerPart3(t: Tendances, tir3: number, poste: Poste): Tendances {
  const attendue = part3Attendue(tir3, poste);
  return t.part3 >= attendue * 0.5 ? t : { ...t, part3: Math.min(0.75, attendue * 0.5) };
}
