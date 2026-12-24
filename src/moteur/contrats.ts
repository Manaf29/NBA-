// Contrats et salary cap (chiffres réels 2026-27, cahier des charges section 9).

import type { Joueur } from './types';

/** Contrats standard au maximum par équipe (les two-way ne comptent pas). */
export const EFFECTIF_MAX = 16;

export interface Contrat {
  /** salaire de la saison en cours, en dollars */
  salaire: number;
  /** saisons restantes, saison en cours comprise */
  annees: number;
  type: 'rookie' | 'standard' | 'max' | 'minimum' | 'twoWay';
  /** dernière saison du contrat : option du joueur ou de l'équipe */
  option?: 'joueur' | 'equipe';
  /** prolongation signée en cours de contrat : nouveau contrat qui démarre à la fin de celui-ci */
  prolongation?: { salaire: number; annees: number; signeeSaison: number; option?: 'joueur' | 'equipe' };
  /** ta décision sur une option d'équipe (par défaut : exercée, le joueur reste) */
  decisionOption?: 'exercee' | 'refusee';
}

export interface SeuilsCap {
  cap: number;
  plancher: number;
  taxe: number;
  apron1: number;
  apron2: number;
  minimum: number;
  /** contrat two-way : ne compte pas dans la masse salariale */
  twoWay: number;
}

/** Saison 2026-27 (clé 2027). */
const CAP_2027: SeuilsCap = {
  cap: 164_961_000,
  plancher: 148_465_000,
  taxe: 200_428_000,
  apron1: 209_015_000,
  apron2: 221_686_000,
  minimum: 1_270_000,
  twoWay: 636_000,
};

/** Hausse annuelle du cap (la NBA plafonne à +10 % ; on prend +7 %). Les règles pourront changer par vote. */
export const HAUSSE_CAP = 0.07;

export function seuilsCap(saison: number): SeuilsCap {
  const k = Math.pow(1 + HAUSSE_CAP, Math.max(0, saison - 2027));
  const r = (x: number) => Math.round((x * k) / 1000) * 1000;
  return {
    cap: r(CAP_2027.cap),
    plancher: r(CAP_2027.plancher),
    taxe: r(CAP_2027.taxe),
    apron1: r(CAP_2027.apron1),
    apron2: r(CAP_2027.apron2),
    minimum: r(CAP_2027.minimum),
    twoWay: r(CAP_2027.twoWay),
  };
}

function stable(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/**
 * Contrat de départ d'un joueur réel : salaire réel 2026-27 ; durée restante estimée (l'import ne donne
 * que la saison en cours) selon l'expérience, le rang de draft, l'âge et le montant.
 */
export function contratInitial(j: Pick<Joueur, 'id' | 'age' | 'salaire' | 'experience' | 'draft' | 'rookie'>, saison = 2027): Contrat {
  const s = seuilsCap(saison);
  const u = stable(j.id + ':contrat');
  const salaire = j.salaire ?? 0;
  if (salaire < s.minimum * 0.9) return { salaire: s.twoWay, annees: 1 + (u < 0.5 ? 1 : 0), type: 'twoWay' };
  const exp = j.experience ?? 0;
  // L'import ne connaît le rang de draft que des rookies 2026 : pour les autres jeunes, on reconnaît
  // l'échelle rookie à l'expérience, à l'âge et au montant.
  const premierTour = j.draft ? j.draft.choix <= 30 : exp <= 3 && j.age <= 24 && salaire >= 2_000_000 && salaire <= 18_000_000;
  if (premierTour && exp <= 3) return { salaire, annees: Math.max(1, 4 - exp), type: 'rookie', option: 'equipe' };
  if (j.draft && j.draft.choix > 30 && exp <= 1) return { salaire, annees: 2 + (u < 0.4 ? 1 : 0), type: 'rookie' };
  let annees: number;
  if (j.age >= 34) annees = 1 + (u < 0.3 ? 1 : 0);
  else if (j.age >= 31) annees = 1 + Math.floor(u * 3);
  else if (salaire >= 30_000_000) annees = 2 + Math.floor(u * 3);
  else annees = 1 + Math.floor(u * 4);
  const type = salaire >= s.cap * 0.3 ? 'max' : salaire <= s.minimum * 1.6 ? 'minimum' : 'standard';
  const option = annees >= 2 && u > 0.75 ? ('joueur' as const) : undefined;
  return { salaire, annees, type, ...(option ? { option } : {}) };
}

/**
 * Valeur de marché annuelle d'un joueur (ce qu'il peut demander) : selon sa note, son âge et son potentiel.
 * Sert à la free agency, aux prolongations et à la valeur des trades. Une seule logique pour tout le monde.
 */
export function valeurMarche(j: Pick<Joueur, 'general' | 'potentiel' | 'age'>, saison: number): number {
  const s = seuilsCap(saison);
  const g = j.general + (j.age <= 24 ? (j.potentiel - j.general) * 0.35 : 0);
  // Part du cap demandée selon le niveau (points d'appui interpolés).
  const appuis: [number, number][] = [
    [68, 0.0077],
    [70, 0.02],
    [72, 0.04],
    [75, 0.07],
    [78, 0.11],
    [81, 0.16],
    [84, 0.22],
    [87, 0.27],
    [90, 0.32],
    [93, 0.35],
  ];
  let part = appuis[0][1];
  if (g >= appuis[appuis.length - 1][0]) part = 0.35;
  else
    for (let i = 1; i < appuis.length; i++) {
      if (g <= appuis[i][0]) {
        const [x0, y0] = appuis[i - 1];
        const [x1, y1] = appuis[i];
        part = g <= x0 ? y0 : y0 + ((g - x0) * (y1 - y0)) / (x1 - x0);
        break;
      }
    }
  const ageCoef = j.age >= 34 ? 0.6 : j.age >= 32 ? 0.8 : j.age >= 30 ? 0.92 : 1;
  const max = s.cap * (j.age >= 30 ? 0.35 : j.age >= 26 ? 0.3 : 0.25);
  return Math.round(Math.max(s.minimum, Math.min(max, s.cap * part * ageCoef)) / 10_000) * 10_000;
}

/** Masse salariale d'une liste de joueurs (les two-way ne comptent pas). */
export function masseSalariale(joueurs: Joueur[]): number {
  return joueurs.reduce((t, j) => t + (j.contrat && j.contrat.type !== 'twoWay' ? j.contrat.salaire : 0), 0);
}

/** Salaire d'un joueur coupé, encore compté dans la masse salariale de son ancien club jusqu'à la saison `fin` comprise. */
export interface SalaireMort {
  equipeId: string;
  joueurId: string;
  nom: string;
  salaire: number;
  fin: number;
}

/** Ce que les joueurs coupés pèsent encore dans la masse salariale d'un club. */
export function masseCoupes(ligue: { saison: number; salairesMorts?: SalaireMort[] }, equipeId: string): number {
  return (ligue.salairesMorts ?? []).filter((s) => s.equipeId === equipeId && s.fin >= ligue.saison).reduce((t, s) => t + s.salaire, 0);
}

/** Un petit contrat (jusqu'à deux fois le minimum) n'est pas garanti : le couper ne coûte rien. */
export function contratGaranti(c: Contrat, saison: number): boolean {
  return c.type !== 'twoWay' && c.salaire > seuilsCap(saison).minimum * 2;
}

export type StatutCap = 'sousCap' | 'auDessusCap' | 'taxe' | 'apron1' | 'apron2';

export function statutCap(masse: number, saison: number): StatutCap {
  const s = seuilsCap(saison);
  if (masse >= s.apron2) return 'apron2';
  if (masse >= s.apron1) return 'apron1';
  if (masse >= s.taxe) return 'taxe';
  if (masse >= s.cap) return 'auDessusCap';
  return 'sousCap';
}

export const LIBELLE_STATUT_CAP: Record<StatutCap, string> = {
  sousCap: 'Sous le salary cap',
  auDessusCap: 'Au-dessus du cap',
  taxe: 'Taxe de luxe',
  apron1: 'Au-dessus du 1er apron',
  apron2: 'Au-dessus du 2e apron',
};

/** Taxe de luxe due (barème NBA par tranches de 5 M$, simplifié). */
export function taxeDeLuxe(masse: number, saison: number): number {
  const s = seuilsCap(saison);
  let reste = masse - s.taxe;
  if (reste <= 0) return 0;
  const tranche = 5_000_000 * Math.pow(1 + HAUSSE_CAP, Math.max(0, saison - 2027));
  const taux = [1.5, 1.75, 2.5, 3.25];
  let total = 0;
  let i = 0;
  while (reste > 0) {
    const part = Math.min(reste, tranche);
    total += part * (taux[i] ?? taux[3] + 0.5 * (i - 3));
    reste -= part;
    i++;
  }
  return Math.round(total);
}

export function formaterMillions(x: number): string {
  return `${(x / 1e6).toFixed(1).replace('.', ',')} M$`;
}
