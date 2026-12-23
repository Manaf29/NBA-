import { LIGUE } from './marque';
// Droits TV (mode Commissaire), comme en vrai : aux États-Unis, trois diffuseurs nationaux se partagent les matchs
// (ESPN/ABC, NBC/Peacock, Prime Video : l'accord de 11 ans signé en 2024, 76 milliards de dollars, jusqu'en 2036),
// chacun avec ses soirées, ses affiches de Noël, ses tours de playoffs. À l'étranger, un contrat par marché (Chine,
// Canada, France, Royaume-Uni…), plus courts. La satisfaction de chaque diffuseur suit les audiences de ses matchs ;
// elle pèse quand le contrat arrive à échéance : appel d'offres, relance des enchères, nouveaux venus (Netflix,
// YouTube, Apple…), clause de sortie, prolongation anticipée. Les montants alimentent les revenus de la ligue.

import { notifier } from './notifications';
import { publier } from './actualites';
import { Aleatoire, hacher } from './rng';
import type { Ligue, Serie } from './saison';
import { instant as instantDe, ouvrirDossier, siegeDe, type OptionDossier, type Siege } from './siege';
import type { ResultatMatch } from './types';

export type Marche =
  | 'us'
  | 'canada'
  | 'chine'
  | 'france'
  | 'royaumeuni'
  | 'europe'
  | 'japon'
  | 'amlat'
  | 'bresil'
  | 'afrique'
  | 'inde'
  | 'moyenorient'
  | 'philippines'
  | 'australie';

export interface Diffuseur {
  id: string;
  nom: string;
  icone: string;
  type: 'tv' | 'streaming';
  marches: Marche[];
  /** moyens financiers (0-100) */
  puissance: number;
  /** portée de ses chaînes aux États-Unis (1 = une grande chaîne du câble) */
  portee: number;
  chaine: string;
  chainePremium?: string;
  chaineStreaming?: string;
}

export const DIFFUSEURS: Diffuseur[] = [
  {
    id: 'espn',
    nom: 'Hoop Network / ABN (groupe Magicland)',
    icone: '🔴',
    type: 'tv',
    marches: ['us'],
    puissance: 95,
    portee: 1,
    chaine: 'Hoop Network',
    chainePremium: 'ABC',
    chaineStreaming: 'Hoop+',
  },
  {
    id: 'nbc',
    nom: 'NBC / Peacock',
    icone: '🦚',
    type: 'tv',
    marches: ['us'],
    puissance: 90,
    portee: 1,
    chaine: 'NBC',
    chainePremium: 'NBC',
    chaineStreaming: 'Peacock',
  },
  {
    id: 'amazon',
    nom: 'StreamBox (groupe Nile)',
    icone: '📦',
    type: 'streaming',
    marches: ['us', 'royaumeuni', 'france', 'europe', 'japon', 'bresil', 'inde'],
    puissance: 98,
    portee: 0.85,
    chaine: 'StreamBox',
  },
  {
    id: 'tnt',
    nom: 'Titan Sports (groupe Brothers)',
    icone: '🟦',
    type: 'tv',
    marches: ['us', 'royaumeuni'],
    puissance: 70,
    portee: 0.95,
    chaine: 'Titan Sports',
    chaineStreaming: 'Max',
  },
  {
    id: 'netflix',
    nom: 'ScreenFlow',
    icone: '🎬',
    type: 'streaming',
    marches: ['us', 'canada', 'france', 'royaumeuni', 'europe', 'bresil', 'amlat', 'inde'],
    puissance: 92,
    portee: 0.9,
    chaine: 'ScreenFlow',
  },
  {
    id: 'youtube',
    nom: 'ClipTube (groupe Search)',
    icone: '▶️',
    type: 'streaming',
    marches: ['us', 'inde', 'afrique', 'philippines', 'bresil'],
    puissance: 88,
    portee: 0.8,
    chaine: 'ClipTube',
  },
  {
    id: 'apple',
    nom: 'Orchard TV',
    icone: '🍎',
    type: 'streaming',
    marches: ['us', 'canada', 'royaumeuni', 'australie'],
    puissance: 90,
    portee: 0.6,
    chaine: 'Orchard TV',
  },
  {
    id: 'cbs',
    nom: 'CBS / Paramount+',
    icone: '👁️',
    type: 'tv',
    marches: ['us'],
    puissance: 74,
    portee: 1.05,
    chaine: 'CBS',
    chainePremium: 'CBS',
    chaineStreaming: 'Paramount+',
  },
  {
    id: 'fox',
    nom: 'FOX Sports',
    icone: '🦊',
    type: 'tv',
    marches: ['us'],
    puissance: 78,
    portee: 1.05,
    chaine: 'FS1',
    chainePremium: 'FOX',
    chaineStreaming: 'Fox One',
  },
  { id: 'tencent', nom: 'Dragon Video', icone: '🐧', type: 'streaming', marches: ['chine'], puissance: 85, portee: 0, chaine: 'Dragon Video' },
  { id: 'migu', nom: 'Migu (China Mobile)', icone: '📱', type: 'streaming', marches: ['chine'], puissance: 72, portee: 0, chaine: 'Migu' },
  { id: 'cctv', nom: 'CCTV-5', icone: '📺', type: 'tv', marches: ['chine'], puissance: 60, portee: 0, chaine: 'CCTV-5' },
  { id: 'rogers', nom: 'Sportsnet (Rogers)', icone: '🍁', type: 'tv', marches: ['canada'], puissance: 70, portee: 0, chaine: 'Sportsnet' },
  { id: 'tsn', nom: 'TSN (Bell)', icone: '🇨🇦', type: 'tv', marches: ['canada'], puissance: 66, portee: 0, chaine: 'TSN' },
  { id: 'bein', nom: 'Crescent Sports', icone: '🟣', type: 'tv', marches: ['france', 'moyenorient', 'afrique'], puissance: 62, portee: 0, chaine: 'Crescent Sports' },
  { id: 'canalplus', nom: 'Hexagone Sport', icone: '⚫', type: 'tv', marches: ['france', 'afrique'], puissance: 64, portee: 0, chaine: 'Hexagone Sport' },
  { id: 'sky', nom: 'Isles Sports', icone: '🔵', type: 'tv', marches: ['royaumeuni', 'europe'], puissance: 72, portee: 0, chaine: 'Isles Sports' },
  { id: 'dazn', nom: 'Arena Stream', icone: '🥊', type: 'streaming', marches: ['europe', 'japon', 'bresil', 'canada'], puissance: 66, portee: 0, chaine: 'Arena Stream' },
  { id: 'rakuten', nom: 'Rakuten', icone: '🗾', type: 'streaming', marches: ['japon'], puissance: 62, portee: 0, chaine: 'Rakuten TV' },
  { id: 'espnint', nom: 'Hoop Network International', icone: '🌎', type: 'tv', marches: ['amlat', 'bresil', 'australie'], puissance: 68, portee: 0, chaine: 'Hoop Network' },
  { id: 'supersport', nom: 'SuperSport', icone: '🦁', type: 'tv', marches: ['afrique'], puissance: 46, portee: 0, chaine: 'SuperSport' },
  { id: 'startimes', nom: 'StarTimes', icone: '⭐', type: 'tv', marches: ['afrique'], puissance: 40, portee: 0, chaine: 'StarTimes' },
  { id: 'jiostar', nom: 'JioStar', icone: '🇮🇳', type: 'streaming', marches: ['inde'], puissance: 74, portee: 0, chaine: 'JioHotstar' },
  { id: 'cignal', nom: 'Cignal TV', icone: '🏝️', type: 'tv', marches: ['philippines'], puissance: 45, portee: 0, chaine: 'Cignal' },
  { id: 'kayo', nom: 'Kayo / Foxtel', icone: '🦘', type: 'streaming', marches: ['australie'], puissance: 52, portee: 0, chaine: 'Kayo' },
  { id: 'shahid', nom: 'Shahid (MBC)', icone: '🌙', type: 'streaming', marches: ['moyenorient'], puissance: 55, portee: 0, chaine: 'Shahid' },
  { id: 'globo', nom: 'Globo', icone: '🇧🇷', type: 'tv', marches: ['bresil'], puissance: 58, portee: 0, chaine: 'SporTV' },
];

export const diffuseur = (id: string): Diffuseur => DIFFUSEURS.find((d) => d.id === id) ?? { ...DIFFUSEURS[0], id, nom: id, chaine: id };

export const MARCHES: Record<Marche, { nom: string; drapeau: string; valeur: number; duree: [number, number] }> = {
  us: { nom: 'États-Unis', drapeau: '🇺🇸', valeur: 0, duree: [3, 6] },
  chine: { nom: 'Chine', drapeau: '🇨🇳', valeur: 300, duree: [2, 4] },
  canada: { nom: 'Canada', drapeau: '🇨🇦', valeur: 140, duree: [2, 4] },
  europe: { nom: 'Europe (Allemagne, Italie, Espagne…)', drapeau: '🇪🇺', valeur: 70, duree: [2, 4] },
  amlat: { nom: 'Amérique latine', drapeau: '🌎', valeur: 45, duree: [2, 4] },
  japon: { nom: 'Japon', drapeau: '🇯🇵', valeur: 35, duree: [2, 4] },
  royaumeuni: { nom: 'Royaume-Uni', drapeau: '🇬🇧', valeur: 30, duree: [2, 4] },
  philippines: { nom: 'Philippines', drapeau: '🇵🇭', valeur: 30, duree: [2, 4] },
  france: { nom: 'France', drapeau: '🇫🇷', valeur: 25, duree: [2, 4] },
  bresil: { nom: 'Brésil', drapeau: '🇧🇷', valeur: 25, duree: [2, 4] },
  australie: { nom: 'Australie', drapeau: '🇦🇺', valeur: 20, duree: [2, 4] },
  inde: { nom: 'Inde', drapeau: '🇮🇳', valeur: 15, duree: [2, 4] },
  moyenorient: { nom: 'Moyen-Orient', drapeau: '🌙', valeur: 15, duree: [2, 4] },
  afrique: { nom: 'Afrique', drapeau: '🌍', valeur: 10, duree: [2, 4] },
};
export const ORDRE_MARCHES = Object.keys(MARCHES) as Marche[];

/** Une soirée de matchs nationaux dans un lot américain. */
export interface Grille {
  /** jour de la semaine (0 = dimanche) */
  jour: number;
  n: number;
  type?: 'premium' | 'streaming';
}

export interface ContratTV {
  id: string;
  marche: Marche;
  /** nom du lot (« Lot A : Hoop Network/ABN », « France »…) */
  lot: string;
  diffuseur: string;
  /** M$ par an (cette saison) */
  montant: number;
  debut: number;
  /** dernière saison couverte */
  fin: number;
  /** hausse annuelle prévue au contrat */
  hausse: number;
  grille?: Grille[];
  noel?: boolean;
  playin?: boolean;
  finales?: boolean;
  /** finale de conférence attribuée : 'pair' = Est les saisons paires, Ouest les impaires ; 'impair' l'inverse */
  finaleConf?: 'pair' | 'impair';
  /** poids dans les deux premiers tours des playoffs */
  playoffs?: number;
  exclusif?: boolean;
  /** 0-100 */
  satisfaction: number;
  /** cumul de la saison : audience réelle et audience attendue de ses matchs */
  audience: number;
  attendu: number;
  matchs: number;
  /** nouveau contrat déjà signé, qui prend le relais après `fin` */
  suivant?: { diffuseur: string; montant: number; fin: number; hausse: number; exclusif?: boolean };
  /** clause de sortie exercée */
  sortie?: boolean;
  /** dernière moyenne de saison (millions) et satisfaction en fin de saison */
  historique?: { saison: number; moyenne: number; satisfaction: number }[];
}

export interface Creneau {
  contrat: string;
  chaine: string;
  portee: number;
}

export interface EtatTV {
  contrats: ContratTV[];
  /** contrats terminés */
  archives: { id: string; lot: string; marche: Marche; diffuseur: string; montant: number; debut: number; fin: number }[];
  /** saison du cumul des audiences */
  saison: number;
  /** appels d'offres en cours (clé → tour) */
  enchères?: Record<string, number>;
  /** 2 : contrats de départ ramenés à deux saisons */
  version?: number;
}

// ---------------------------------------------------------------------------------------------------------
// État de départ : les vrais contrats en vigueur en 2026-27.
// ---------------------------------------------------------------------------------------------------------

function contratsInitiaux(saison: number): ContratTV[] {
  const c = (x: Omit<ContratTV, 'satisfaction' | 'audience' | 'attendu' | 'matchs' | 'debut' | 'hausse'> & { debut?: number; hausse?: number }): ContratTV => ({
    debut: saison - 1,
    hausse: 0.03,
    satisfaction: 62,
    audience: 0,
    attendu: 0,
    matchs: 0,
    ...x,
  });
  return [
    c({
      id: 'us-a',
      marche: 'us',
      lot: 'Lot A — Hoop Network / ABN',
      diffuseur: 'espn',
      montant: 2600,
      fin: 2028,
      grille: [
        { jour: 3, n: 2 },
        { jour: 5, n: 2 },
        { jour: 6, n: 1, type: 'premium' },
      ],
      noel: true,
      finales: true,
      finaleConf: 'pair',
      playoffs: 1,
    }),
    c({
      id: 'us-b',
      marche: 'us',
      lot: 'Lot B — NBC / Peacock',
      diffuseur: 'nbc',
      montant: 2500,
      fin: 2028,
      grille: [
        { jour: 2, n: 2 },
        { jour: 0, n: 1, type: 'premium' },
        { jour: 1, n: 1, type: 'streaming' },
      ],
      finaleConf: 'impair',
      playoffs: 1,
    }),
    c({
      id: 'us-c',
      marche: 'us',
      lot: 'Lot C — StreamBox',
      diffuseur: 'amazon',
      montant: 1800,
      fin: 2028,
      grille: [{ jour: 4, n: 2 }],
      playin: true,
      playoffs: 0.8,
    }),
    c({ id: 'intl-chine', marche: 'chine', lot: 'Chine', diffuseur: 'tencent', montant: 300, fin: 2028 }),
    c({ id: 'intl-canada', marche: 'canada', lot: 'Canada', diffuseur: 'rogers', montant: 140, fin: 2028 }),
    c({ id: 'intl-europe', marche: 'europe', lot: 'Europe', diffuseur: 'dazn', montant: 70, fin: 2028 }),
    c({ id: 'intl-amlat', marche: 'amlat', lot: 'Amérique latine', diffuseur: 'espnint', montant: 45, fin: 2028 }),
    c({ id: 'intl-japon', marche: 'japon', lot: 'Japon', diffuseur: 'rakuten', montant: 35, fin: 2028 }),
    c({ id: 'intl-royaumeuni', marche: 'royaumeuni', lot: 'Royaume-Uni', diffuseur: 'sky', montant: 30, fin: 2028 }),
    c({ id: 'intl-philippines', marche: 'philippines', lot: 'Philippines', diffuseur: 'cignal', montant: 30, fin: 2028 }),
    c({ id: 'intl-france', marche: 'france', lot: 'France', diffuseur: 'bein', montant: 25, fin: 2027 }),
    c({ id: 'intl-australie', marche: 'australie', lot: 'Australie', diffuseur: 'kayo', montant: 20, fin: 2028 }),
    c({ id: 'intl-afrique', marche: 'afrique', lot: 'Afrique', diffuseur: 'canalplus', montant: 10, fin: 2028 }),
  ];
}

export function tvDe(ligue: Ligue): EtatTV {
  const siege = siegeDe(ligue);
  // Les montants de départ font déjà partie des revenus de la ligue.
  siege.tv ??= { contrats: contratsInitiaux(Math.max(2027, siege.mandat.debut)), archives: [], saison: ligue.saison, version: 2 };
  // Anciennes parties : les contrats de départ (jusqu'en 2036…) sont ramenés à deux saisons.
  if ((siege.tv.version ?? 1) < 2) {
    siege.tv.version = 2;
    const limite = Math.max(2028, ligue.saison + (ligue.phase === 'intersaison' ? 0 : 1));
    for (const c of siege.tv.contrats) if (!c.suivant && c.debut <= 2026 && c.fin > limite) c.fin = limite;
  }
  return siege.tv;
}

export const totalTV = (ligue: Ligue) => tvDe(ligue).contrats.reduce((s, c) => s + c.montant, 0);
export const totalTVUS = (ligue: Ligue) =>
  tvDe(ligue)
    .contrats.filter((c) => c.marche === 'us')
    .reduce((s, c) => s + c.montant, 0);

export function nomChaine(c: ContratTV, type?: Grille['type']): string {
  const d = diffuseur(c.diffuseur);
  return type === 'premium' ? (d.chainePremium ?? d.chaine) : type === 'streaming' ? (d.chaineStreaming ?? d.chaine) : d.chaine;
}

function porteeDe(c: ContratTV, type?: Grille['type']): number {
  const d = diffuseur(c.diffuseur);
  const p = d.portee || 0.8;
  return p * (type === 'premium' ? 1.3 : type === 'streaming' ? 0.55 : 1) * (c.exclusif ? 0.9 : 1);
}

const contratsUS = (ligue: Ligue) => tvDe(ligue).contrats.filter((c) => c.marche === 'us' && c.debut < ligue.saison + 1);

/** Les matchs nationaux du soir (jour de la semaine). Le 25 décembre, tout passe chez le diffuseur de Noël. */
export function chainesDuJour(ligue: Ligue, jourSemaine: number, noel: boolean): Creneau[] {
  const us = contratsUS(ligue);
  if (noel) {
    const c = us.find((x) => x.noel) ?? us[0];
    if (!c) return [];
    return [0, 1, 2, 3, 4].map((i) => ({
      contrat: c.id,
      chaine: nomChaine(c, i % 2 ? undefined : 'premium'),
      portee: porteeDe(c, i % 2 ? undefined : 'premium'),
    }));
  }
  const res: Creneau[] = [];
  for (const c of us)
    for (const g of c.grille ?? [])
      if (g.jour === jourSemaine) for (let k = 0; k < g.n; k++) res.push({ contrat: c.id, chaine: nomChaine(c, g.type), portee: porteeDe(c, g.type) });
  // Les soirées « premium » (ABC, NBC le dimanche) passent en premier : elles ont les meilleures affiches.
  return res.sort((a, b) => b.portee - a.portee);
}

/** Chaîne d'un match de play-in ou de playoffs. */
export function chainePlayoffs(ligue: Ligue, r: ResultatMatch, s: Serie | undefined): Creneau | null {
  const us = contratsUS(ligue);
  if (!us.length) return null;
  const mk = (c: ContratTV, type?: Grille['type']): Creneau => ({ contrat: c.id, chaine: nomChaine(c, type), portee: porteeDe(c, type) });
  if (r.phase === 'playin') return mk(us.find((c) => c.playin) ?? us[0]);
  const tour = s?.tour ?? 1;
  if (tour === 4) return mk(us.find((c) => c.finales) ?? us[0], 'premium');
  if (tour === 3 && s) {
    const pair = ligue.saison % 2 === 0;
    const cle = (s.conference === 'Est') === pair ? 'pair' : 'impair';
    const c = us.find((x) => x.finaleConf === cle) ?? us[0];
    return mk(c, c.finales ? undefined : 'premium');
  }
  const poids = us.map((c) => c.playoffs ?? 0);
  const total = poids.reduce((a, b) => a + b, 0) || 1;
  let x = ((hacher(r.id) % 1000) / 1000) * total;
  for (let i = 0; i < us.length; i++) {
    x -= poids[i];
    if (x < 0) return mk(us[i]);
  }
  return mk(us[0]);
}

export function enregistrerAudienceContrat(ligue: Ligue, contratId: string, audience: number, attendu: number): void {
  const tv = tvDe(ligue);
  if (tv.saison !== ligue.saison) {
    tv.saison = ligue.saison;
    for (const c of tv.contrats) {
      c.audience = 0;
      c.attendu = 0;
      c.matchs = 0;
    }
  }
  const c = tv.contrats.find((x) => x.id === contratId);
  if (!c) return;
  c.audience += audience;
  c.attendu += attendu;
  c.matchs++;
}

export const moyenneContrat = (c: ContratTV) => (c.matchs ? c.audience / c.matchs : 0);
export const ratioContrat = (c: ContratTV) => (c.attendu > 0 ? c.audience / c.attendu : 1);

/** Part des marchés couverts (pondérée par leur valeur) : le rayonnement mondial en dépend. */
export function couverture(ligue: Ligue): number {
  const couverts = new Set(tvDe(ligue).contrats.map((c) => c.marche));
  const tot = ORDRE_MARCHES.filter((m) => m !== 'us').reduce((s, m) => s + MARCHES[m].valeur, 0);
  const ok = ORDRE_MARCHES.filter((m) => m !== 'us' && couverts.has(m)).reduce((s, m) => s + MARCHES[m].valeur, 0);
  return ok / tot;
}

/** Bonus (ou malus) de l'indicateur mondial selon les marchés couverts (0 au départ). */
export const bonusMondialTV = (ligue: Ligue) => Math.max(-8, Math.min(2, (couverture(ligue) - 0.93) * 15));

// ---------------------------------------------------------------------------------------------------------
// Chaque semaine : la satisfaction des diffuseurs.
// ---------------------------------------------------------------------------------------------------------

export function semaineTV(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  const tv = tvDe(ligue);
  const enJeu = ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs';
  for (const c of tv.contrats) {
    let cible: number;
    if (c.marche === 'us') {
      if (!enJeu || c.matchs < 4 || tv.saison !== ligue.saison) continue;
      cible = 52 + (ratioContrat(c) - 1) * 150;
    } else {
      cible = 52 + (siege.indicateurs.mondial - 58) * 1.4 + (siege.indicateurs.audience - 50) * 0.4;
    }
    cible = Math.max(5, Math.min(95, cible));
    c.satisfaction = Math.max(0, Math.min(100, c.satisfaction + (cible - c.satisfaction) * 0.08));
  }
}

export function libelleSatisfaction(s: number): string {
  if (s >= 80) return 'ravi';
  if (s >= 62) return 'satisfait';
  if (s >= 45) return 'mitigé';
  if (s >= 25) return 'mécontent';
  return 'furieux';
}

/** Lignes du rapport de la semaine sur les diffuseurs américains. */
export function lignesDiffuseurs(ligue: Ligue): string[] {
  return contratsUS(ligue)
    .filter((c) => c.matchs >= 3 && tvDe(ligue).saison === ligue.saison)
    .map(
      (c) =>
        `${diffuseur(c.diffuseur).icone} ${diffuseur(c.diffuseur).nom} : ${moyenneContrat(c).toFixed(2).replace('.', ',')} M de moyenne sur ${c.matchs} matchs (${Math.round(ratioContrat(c) * 100)} % de l’objectif) — ${libelleSatisfaction(c.satisfaction)}.`,
    );
}

// ---------------------------------------------------------------------------------------------------------
// Appels d'offres
// ---------------------------------------------------------------------------------------------------------

export type ActionTV =
  | {
      op: 'signer';
      marche: Marche;
      contrat?: string;
      lot: string;
      diffuseur: string;
      montant: number;
      annees: number;
      exclusif?: boolean;
      immediat?: boolean;
      grille?: Grille[];
    }
  | { op: 'relance'; marche: Marche; contrat?: string; tour: number; offres: OffreTV[] }
  | { op: 'aucun'; marche: Marche; contrat?: string }
  | { op: 'reduction'; contrat: string; pct: number }
  | { op: 'refusReduction'; contrat: string }
  | { op: 'prolonger'; contrat: string; montant: number; annees: number }
  | { op: 'satisfaction'; contrat: string; delta: number }
  | { op: 'lancer'; marche: Marche; contrat: string };

export interface OffreTV {
  diffuseur: string;
  montant: number;
  annees: number;
  exclusif?: boolean;
}

const rngTV = (ligue: Ligue, sel: string) => new Aleatoire((hacher(`tv-${sel}`) ^ ligue.graine) >>> 0);

/** Valeur de marché d'un lot aujourd'hui. */
export function valeurMarche(ligue: Ligue, marche: Marche, contrat?: ContratTV): number {
  const siege = siegeDe(ligue);
  const i = siege.indicateurs;
  const inflation = 1.035 ** Math.max(0, ligue.saison - 2027);
  if (marche === 'us') {
    const base = contrat ? contrat.montant / (1 + contrat.hausse) ** Math.max(0, ligue.saison - contrat.debut - 1) : 1500;
    const audience = contrat && contrat.matchs > 20 ? Math.max(-0.25, Math.min(0.25, (ratioContrat(contrat) - 1) * 0.6)) : 0;
    return base * (1 + audience) * (1 + (i.audience - 50) / 160) * 1.035 ** Math.max(0, ligue.saison - (contrat?.debut ?? ligue.saison));
  }
  return MARCHES[marche].valeur * inflation * (1 + (i.mondial - 60) / 70);
}

function genererOffres(ligue: Ligue, marche: Marche, contrat: ContratTV | undefined, rng: Aleatoire): OffreTV[] {
  const valeur = valeurMarche(ligue, marche, contrat);
  const [dmin, dmax] = MARCHES[marche].duree;
  const occupes = new Set(
    tvDe(ligue)
      .contrats.filter((c) => c.marche === 'us' && c.id !== contrat?.id)
      .map((c) => c.diffuseur),
  );
  const candidats = DIFFUSEURS.filter((d) => d.marches.includes(marche) && !(marche === 'us' && occupes.has(d.id)));
  const offres: OffreTV[] = [];
  for (const d of candidats) {
    const sortant = d.id === contrat?.diffuseur;
    if (sortant && contrat!.satisfaction < 18) continue; // furieux : il ne se représente pas
    if (!sortant && !rng.chance(0.35 + d.puissance / 250)) continue;
    let f = (0.7 + d.puissance / 330) * rng.entre(0.88, 1.12);
    if (sortant) f *= 0.92 + contrat!.satisfaction / 420;
    const exclusif = d.type === 'streaming' && rng.chance(0.5);
    if (exclusif) f *= 1.1;
    offres.push({ diffuseur: d.id, montant: Math.round(valeur * f), annees: rng.entier(dmin, dmax), exclusif: exclusif || undefined });
  }
  return offres.sort((a, b) => b.montant - a.montant).slice(0, 4);
}

function optionsOffres(marche: Marche, contrat: ContratTV | undefined, offres: OffreTV[], tour: number): OptionDossier[] {
  const actuel = contrat?.montant ?? 0;
  const us = marche === 'us';
  const opts: OptionDossier[] = offres.map((o) => {
    const d = diffuseur(o.diffuseur);
    const sortant = o.diffuseur === contrat?.diffuseur;
    const effets: OptionDossier['effets'] = {};
    if (d.type === 'streaming') {
      effets.mondial = us ? 0.5 : 1;
      if (us) effets.audience = o.exclusif ? -2 : -0.5;
    } else {
      effets.audience = us ? 1 : 0;
      effets.mondial = us ? 0 : 1;
    }
    if (o.exclusif && !us) effets.mondial = (effets.mondial ?? 0) - 1.5;
    if (sortant) effets.proprios = 0.5;
    if (o.montant > actuel * 1.15 && actuel) effets.proprios = (effets.proprios ?? 0) + 1.5;
    return {
      libelle: `${d.icone} ${d.nom} : ${o.montant.toLocaleString('fr-FR')} M$/an sur ${o.annees} ans${o.exclusif ? ' (exclusif, payant)' : ''}`,
      detail: `${sortant ? 'Le diffuseur actuel. ' : 'Nouveau diffuseur. '}${d.type === 'streaming' ? 'Plateforme de streaming : grosse portée dans le monde, moins de public à la télé.' : 'Chaîne de télévision : large public.'}`,
      effets,
      revenusFuturs: o.montant - actuel,
      actions: [
        {
          type: 'tv',
          tv: {
            op: 'signer',
            marche,
            contrat: contrat?.id,
            lot: contrat?.lot ?? MARCHES[marche].nom,
            diffuseur: o.diffuseur,
            montant: o.montant,
            annees: o.annees,
            exclusif: o.exclusif,
          },
        },
      ],
    };
  });
  if (tour < 3 && offres.length >= 2)
    opts.push({
      libelle: 'Relancer les enchères (risqué)',
      detail: 'Les offres peuvent monter… ou des candidats se retirer. Le diffuseur actuel n’aime pas ça.',
      effets: { proprios: 0.5 },
      actions: [{ type: 'tv', tv: { op: 'relance', marche, contrat: contrat?.id, tour: tour + 1, offres } }],
    });
  if (!us)
    opts.push({
      libelle: contrat ? 'Ne pas renouveler : League Pass seulement' : 'Ne rien signer pour l’instant',
      effets: { mondial: contrat ? -2 : 0 },
      revenusFuturs: -actuel,
      actions: [{ type: 'tv', tv: { op: 'aucun', marche, contrat: contrat?.id } }],
    });
  return opts;
}

/** Ouvre un appel d'offres (dossier du département des médias). Renvoie un message d'erreur, ou null. */
export function lancerAppelOffres(ligue: Ligue, marche: Marche, contratId?: string, tour = 1, offresPrecedentes?: OffreTV[]): string | null {
  const siege = siegeDe(ligue);
  const tv = tvDe(ligue);
  const contrat = contratId ? tv.contrats.find((c) => c.id === contratId) : tv.contrats.find((c) => c.marche === marche && marche !== 'us');
  if (contrat?.suivant) return 'Le prochain contrat est déjà signé.';
  if (contrat && marche !== 'us' && contrat.fin - ligue.saison > 1) return 'Le contrat en cours court encore plus d’un an : trop tôt pour un appel d’offres.';
  if (contrat && marche === 'us' && contrat.fin - ligue.saison > 1) return 'Le contrat national court encore : il se renégocie pendant sa dernière saison.';
  const cle = `ao-${contrat?.id ?? marche}-${ligue.saison}-${tour}`;
  if (siege.vus.includes(cle)) return 'Un appel d’offres est déjà en cours pour ce marché.';
  const rng = rngTV(ligue, cle);
  let offres: OffreTV[];
  if (offresPrecedentes) {
    // Relance : certains montent, d'autres se retirent.
    offres = offresPrecedentes
      .filter((o) => o.diffuseur === contrat?.diffuseur || rng.chance(0.72))
      .map((o) => ({ ...o, montant: Math.round(o.montant * rng.entre(0.99, 1.12)) }))
      .sort((a, b) => b.montant - a.montant);
    if (contrat) contrat.satisfaction = Math.max(0, contrat.satisfaction - 6);
  } else offres = genererOffres(ligue, marche, contrat, rng);
  if (!offres.length) {
    notifier(ligue, {
      cat: 'siege',
      titre: `📺 ${MARCHES[marche].drapeau} Aucune offre pour ${MARCHES[marche].nom}`,
      texte: 'Personne n’a répondu à l’appel d’offres. Il faudra réessayer la saison prochaine (ou soigner l’image de la ligue dans ce pays).',
      page: 'droitstv',
    });
    siege.vus.push(cle);
    return null;
  }
  const nom = contrat?.lot ?? MARCHES[marche].nom;
  const d = ouvrirDossier(
    ligue,
    siege,
    {
      cle,
      dep: 'medias',
      titre: `📺 Droits TV ${MARCHES[marche].drapeau} ${nom} : ${tour > 1 ? `les enchères relancées (tour ${tour})` : 'les offres sont arrivées'}`,
      texte: contrat
        ? `Le contrat de ${diffuseur(contrat.diffuseur).nom} (${contrat.montant.toLocaleString('fr-FR')} M$/an) se termine après la saison ${contrat.fin}. ${offres.length} diffuseur(s) ont fait une offre. Le nouveau contrat démarrera à la fin de l’actuel.`
        : `Personne ne diffuse la ${LIGUE} en ${MARCHES[marche].nom} en dehors du League Pass. ${offres.length} diffuseur(s) ont répondu à l’appel d’offres ; le contrat démarrerait tout de suite.`,
      echeance: instantDe(ligue) + 14,
      options: optionsOffres(marche, contrat, offres, tour),
    },
    rng,
  );
  return d ? null : 'Appel d’offres impossible pour l’instant.';
}

/** Les décisions de dossiers qui touchent aux droits TV. */
export function appliquerActionTV(ligue: Ligue, siege: Siege, a: ActionTV): string {
  const tv = tvDe(ligue);
  switch (a.op) {
    case 'signer': {
      const ancien = a.contrat ? tv.contrats.find((c) => c.id === a.contrat) : undefined;
      const d = diffuseur(a.diffuseur);
      const hausse = a.marche === 'us' ? 0.035 : 0.03;
      if (ancien && !a.immediat) {
        ancien.suivant = { diffuseur: a.diffuseur, montant: a.montant, fin: ancien.fin + a.annees, hausse, exclusif: a.exclusif };
        if (ancien.diffuseur === a.diffuseur) ancien.satisfaction = Math.min(100, ancien.satisfaction + 8);
        annoncer(
          ligue,
          `${d.nom} ${ancien.diffuseur === a.diffuseur ? 'prolonge' : 'récupère'} les droits TV (${ancien.lot})`,
          a.montant,
          ancien.fin + 1,
          ancien.fin + a.annees,
        );
        return `${d.nom} : ${a.montant.toLocaleString('fr-FR')} M$/an de ${ancien.fin + 1} à ${ancien.fin + a.annees}.`;
      }
      // Marché sans diffuseur (ou nouveau lot) : le contrat démarre tout de suite.
      const c: ContratTV = {
        id: a.contrat ?? `${a.marche === 'us' ? 'us' : 'intl'}-${a.marche === 'us' ? a.lot.replace(/\W+/g, '').toLowerCase() : a.marche}-${ligue.saison}`,
        marche: a.marche,
        lot: a.lot,
        diffuseur: a.diffuseur,
        montant: a.montant,
        debut: ligue.saison - 1,
        fin: ligue.saison - 1 + a.annees,
        hausse,
        exclusif: a.exclusif,
        grille: a.grille,
        playoffs: a.marche === 'us' ? 0 : undefined,
        satisfaction: 65,
        audience: 0,
        attendu: 0,
        matchs: 0,
      };
      tv.contrats = tv.contrats.filter((x) => x.id !== c.id);
      tv.contrats.push(c);
      siege.revenus += a.montant;
      annoncer(ligue, `${d.nom} signe pour diffuser la ${LIGUE} (${a.lot})`, a.montant, ligue.saison, c.fin);
      return `${d.nom} diffuse la ${LIGUE} dès maintenant : +${a.montant} M$/an jusqu’en ${c.fin}.`;
    }
    case 'relance': {
      lancerAppelOffres(ligue, a.marche, a.contrat, a.tour, a.offres);
      return 'Les enchères sont relancées : nouvelles offres dans ton bureau.';
    }
    case 'aucun':
      return a.contrat ? 'Pas de renouvellement : le contrat ira à son terme, puis le marché passera au League Pass.' : 'Pas de contrat pour l’instant.';
    case 'reduction': {
      const c = tv.contrats.find((x) => x.id === a.contrat);
      if (!c) return '';
      const perte = Math.round(c.montant * a.pct);
      c.montant -= perte;
      siege.revenus -= perte;
      c.satisfaction = Math.min(100, c.satisfaction + 22);
      return `${diffuseur(c.diffuseur).nom} paiera ${perte} M$ de moins par an.`;
    }
    case 'refusReduction': {
      const c = tv.contrats.find((x) => x.id === a.contrat);
      if (!c) return '';
      c.satisfaction = Math.max(0, c.satisfaction - 10);
      return `${diffuseur(c.diffuseur).nom} est furieux. S’il le reste, il pourrait activer sa clause de sortie.`;
    }
    case 'prolonger': {
      const c = tv.contrats.find((x) => x.id === a.contrat);
      if (!c) return '';
      const gain = a.montant - c.montant;
      c.montant = a.montant;
      c.fin += a.annees;
      siege.revenus += gain;
      c.satisfaction = Math.min(100, c.satisfaction + 5);
      annoncer(ligue, `${diffuseur(c.diffuseur).nom} prolonge son contrat avec la ${LIGUE}`, a.montant, ligue.saison, c.fin);
      return `${diffuseur(c.diffuseur).nom} : ${a.montant.toLocaleString('fr-FR')} M$/an jusqu’en ${c.fin}.`;
    }
    case 'satisfaction': {
      const c = tv.contrats.find((x) => x.id === a.contrat);
      if (c) c.satisfaction = Math.max(0, Math.min(100, c.satisfaction + a.delta));
      return '';
    }
    case 'lancer': {
      const c = tv.contrats.find((x) => x.id === a.contrat);
      const r = lancerAppelOffres(ligue, a.marche, a.contrat);
      return r ?? `Appel d’offres lancé pour ${c?.lot ?? MARCHES[a.marche].nom} : les offres sont sur ton bureau.`;
    }
  }
}

/**
 * Le département des médias te prévient : au coup d'envoi, les contrats à qui il reste un an (tu peux lancer l'appel
 * d'offres tout de suite) et ceux qui vivent leur dernière saison (les appels d'offres s'ouvriront d'eux-mêmes).
 */
export function alertesContratsTV(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  const tv = tvDe(ligue);
  const libre = (c: ContratTV) => !c.suivant;
  const unAn = tv.contrats.filter((c) => libre(c) && c.fin - ligue.saison === 1).sort((a, b) => b.montant - a.montant);
  const derniere = tv.contrats.filter((c) => libre(c) && c.fin - ligue.saison <= 0);
  const nom = (c: ContratTV) => `${MARCHES[c.marche].drapeau} ${c.lot} (${diffuseur(c.diffuseur).nom}, ${c.montant.toLocaleString('fr-FR')} M$/an)`;
  if (derniere.length)
    notifier(ligue, {
      cat: 'siege',
      titre: `📺 Dernière saison pour ${derniere.length} contrat(s) TV`,
      texte: `Ton département des médias : ${derniere.map(nom).join(', ')} se terminent à la fin de cette saison. Les appels d’offres s’ouvriront un par un à partir du 30e jour, sauf si tu les lances avant depuis la page Droits TV.`,
      page: 'droitstv',
    });
  if (!unAn.length) return;
  const cle = `tv-alerte-${ligue.saison}`;
  if (siege.vus.includes(cle)) return;
  const fin = unAn[0].fin;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle,
      dep: 'medias',
      titre: `📺 Plus qu’un an : ${unAn.length} contrat(s) TV se terminent en ${fin - 1}-${String(fin).slice(2)}`,
      texte: `Ton département des médias te prévient : ${unAn.map(nom).join(', ')} n’ont plus qu’une saison après celle-ci. Tu peux lancer les appels d’offres dès maintenant (les diffuseurs auront le temps de se battre, mais le marché n’a pas encore vu la saison), ou attendre la dernière saison : ils s’ouvriront alors d’eux-mêmes.`,
      echeance: instantDe(ligue) + 25,
      options: [
        {
          libelle: 'Lancer tous les appels d’offres maintenant',
          effets: { proprios: 0.5 },
          actions: unAn.map((c) => ({ type: 'tv' as const, tv: { op: 'lancer' as const, marche: c.marche, contrat: c.id } })),
        },
        ...(unAn.length > 1
          ? [
              {
                libelle: `Lancer seulement ${unAn[0].lot} (le plus gros contrat)`,
                effets: {},
                actions: [{ type: 'tv' as const, tv: { op: 'lancer' as const, marche: unAn[0].marche, contrat: unAn[0].id } }],
              },
            ]
          : []),
        { libelle: 'Attendre la dernière saison', effets: {} },
      ],
    },
    rngTV(ligue, cle),
  );
}

function annoncer(ligue: Ligue, titre: string, montant: number, debut: number, fin: number) {
  publier(ligue, {
    type: 'evenement',
    equipes: [],
    joueurs: [],
    titre: `📺 ${titre}`,
    texte: `Accord de ${montant.toLocaleString('fr-FR')} millions de dollars par an, de ${debut} à ${fin}.`,
    importance: montant >= 500 ? 3 : 1,
  });
}

// ---------------------------------------------------------------------------------------------------------
// Le fil de la saison
// ---------------------------------------------------------------------------------------------------------

/** Chaque jour : les appels d'offres qui doivent s'ouvrir. */
export function journeeTV(ligue: Ligue): void {
  if (ligue.phase !== 'saison' || ligue.jour < 30) return;
  const tv = tvDe(ligue);
  // Les appels d'offres de la dernière saison s'étalent : un nouveau tous les 10 jours environ.
  const aOuvrir = tv.contrats.filter((c) => c.fin - ligue.saison <= 0).sort((a, b) => b.montant - a.montant);
  for (const [i, c] of aOuvrir.entries()) {
    if (!c.suivant && ligue.jour >= 30 + i * 8) {
      const cle = `ao-${c.id}-${ligue.saison}-1`;
      if (!siegeDe(ligue).vus.includes(cle)) lancerAppelOffres(ligue, c.marche, c.id);
    }
  }
}

/** Fin de saison : hausses annuelles, contrats qui expirent, diffuseurs ravis ou furieux. */
export function finSaisonTV(ligue: Ligue): string[] {
  const siege = siegeDe(ligue);
  const tv = tvDe(ligue);
  const rng = rngTV(ligue, `fin-${ligue.saison}`);
  const lignes: string[] = [];
  const avant = totalTV(ligue);
  for (const c of [...tv.contrats]) {
    (c.historique ??= []).push({ saison: ligue.saison, moyenne: Math.round(moyenneContrat(c) * 100) / 100, satisfaction: Math.round(c.satisfaction) });
    if (c.historique.length > 20) c.historique.shift();
    if (c.fin <= ligue.saison) {
      tv.archives.push({ id: c.id, lot: c.lot, marche: c.marche, diffuseur: c.diffuseur, montant: c.montant, debut: c.debut, fin: c.fin });
      if (c.suivant) {
        const s = c.suivant;
        const change = s.diffuseur !== c.diffuseur;
        c.diffuseur = s.diffuseur;
        c.montant = s.montant;
        c.debut = c.fin;
        c.fin = s.fin;
        c.hausse = s.hausse;
        c.exclusif = s.exclusif;
        c.suivant = undefined;
        c.sortie = undefined;
        if (change) c.satisfaction = 65;
        lignes.push(`${c.lot} : nouveau contrat avec ${diffuseur(c.diffuseur).nom} (${c.montant.toLocaleString('fr-FR')} M$/an).`);
      } else {
        tv.contrats = tv.contrats.filter((x) => x !== c);
        lignes.push(`${c.lot} : plus de diffuseur (${c.montant} M$/an perdus).`);
        notifier(ligue, {
          cat: 'siege',
          titre: `📺 ${c.lot} : plus de diffuseur`,
          texte: `Le contrat avec ${diffuseur(c.diffuseur).nom} est terminé sans repreneur. Lance un appel d’offres depuis la page des droits TV.`,
          page: 'droitstv',
        });
      }
    } else c.montant = Math.round(c.montant * (1 + c.hausse));
  }
  siege.revenus += totalTV(ligue) - avant;
  // Diffuseurs : prolongation anticipée, demande de réduction, clause de sortie.
  for (const c of tv.contrats) {
    const reste = c.fin - ligue.saison;
    if (c.suivant || reste < 1) continue;
    const d = diffuseur(c.diffuseur);
    if (c.satisfaction >= 84 && reste <= 2) {
      const annees = c.marche === 'us' ? rng.entier(3, 5) : rng.entier(2, 3);
      const montant = Math.round(c.montant * rng.entre(1.12, 1.25));
      ouvrirDossier(
        ligue,
        siege,
        {
          cle: `tv-prolong-${c.id}-${ligue.saison}`,
          dep: 'medias',
          titre: `📺 ${d.nom} veut prolonger avant l’heure`,
          texte: `Ravi des audiences, ${d.nom} propose de prolonger son contrat (${c.lot}) de ${annees} ans, à ${montant.toLocaleString('fr-FR')} M$/an dès maintenant (au lieu de ${c.montant.toLocaleString('fr-FR')}). Sur le marché libre, tu pourrais peut-être obtenir plus… ou moins.`,
          echeance: instantDe(ligue) + 20,
          options: [
            {
              libelle: `Accepter : ${montant.toLocaleString('fr-FR')} M$/an jusqu’en ${c.fin + annees}`,
              effets: { proprios: 1.5 },
              revenusFuturs: montant - c.montant,
              actions: [{ type: 'tv', tv: { op: 'prolonger', contrat: c.id, montant, annees } }],
            },
            {
              libelle: 'Refuser : on ira sur le marché à l’échéance',
              effets: { proprios: -0.5 },
              actions: [{ type: 'tv', tv: { op: 'satisfaction', contrat: c.id, delta: -6 } }],
            },
          ],
        },
        rng,
      );
    } else if (c.satisfaction < 12 && c.marche === 'us' && reste >= 2) {
      // Clause de sortie : le diffuseur s'en va à la fin de la saison prochaine.
      c.fin = ligue.saison + 1;
      c.sortie = true;
      notifier(ligue, {
        cat: 'siege',
        titre: `📺 ${d.nom} active sa clause de sortie !`,
        texte: `Furieux des audiences, ${d.nom} quittera la ${LIGUE} après la saison ${c.fin}. Il faudra trouver un nouveau diffuseur pour le ${c.lot}.`,
        page: 'droitstv',
      });
      siege.indicateurs.proprios = Math.max(0, siege.indicateurs.proprios - 4);
      publier(ligue, {
        type: 'evenement',
        equipes: [],
        joueurs: [],
        titre: `📺 ${d.nom} va quitter la ${LIGUE}`,
        texte: `Le diffuseur active sa clause de sortie après des audiences décevantes.`,
        importance: 3,
      });
    } else if (c.satisfaction < 28) {
      const pct = c.marche === 'us' ? 0.06 : 0.15;
      ouvrirDossier(
        ligue,
        siege,
        {
          cle: `tv-reduc-${c.id}-${ligue.saison}`,
          dep: 'medias',
          titre: `📺 ${d.nom} demande une baisse de son contrat`,
          texte: `Les audiences ne sont pas au niveau promis : ${d.nom} (${c.lot}) réclame ${Math.round(pct * 100)} % de baisse, soit ${Math.round(c.montant * pct)} M$ par an. Refuser, c’est risquer qu’il se braque${c.marche === 'us' ? ' et active sa clause de sortie' : ''}.`,
          echeance: instantDe(ligue) + 20,
          options: [
            {
              libelle: `Accepter la baisse (−${Math.round(c.montant * pct)} M$/an)`,
              effets: { proprios: -1.5, image: 0.5 },
              revenusFuturs: -Math.round(c.montant * pct),
              actions: [{ type: 'tv', tv: { op: 'reduction', contrat: c.id, pct } }],
            },
            {
              libelle: 'Refuser : un contrat est un contrat',
              effets: { proprios: 1 },
              actions: [{ type: 'tv', tv: { op: 'refusReduction', contrat: c.id } }],
            },
          ],
        },
        rng,
      );
    }
  }
  return lignes;
}

/** Données d'un nouveau lot de streaming (Netflix, YouTube, Apple…) le dimanche après-midi. */
export function offreNouveauLot(ligue: Ligue, rng: Aleatoire): { d: Diffuseur; options: OptionDossier[] } | null {
  const tv = tvDe(ligue);
  if (tv.contrats.some((c) => c.id.startsWith('us-d'))) return null;
  const occupes = new Set(tv.contrats.filter((c) => c.marche === 'us').map((c) => c.diffuseur));
  const libres = DIFFUSEURS.filter((d) => d.marches.includes('us') && d.type === 'streaming' && !occupes.has(d.id));
  if (!libres.length) return null;
  const d = libres[rng.entier(0, libres.length - 1)];
  const exclusif = Math.round(rng.entre(230, 300) * 1.035 ** Math.max(0, ligue.saison - 2027));
  const partage = Math.round(exclusif * 0.45);
  const lot = 'Lot D — Dimanche après-midi';
  return {
    d,
    options: [
      {
        libelle: `Accord exclusif : ${exclusif} M$/an sur 5 ans`,
        detail: 'Un match chaque dimanche après-midi, seulement sur la plateforme.',
        effets: { audience: -1.5, mondial: 3, joueurs: 1 },
        revenusFuturs: exclusif,
        actions: [
          {
            type: 'tv',
            tv: {
              op: 'signer',
              marche: 'us',
              contrat: 'us-d',
              lot,
              diffuseur: d.id,
              montant: exclusif,
              annees: 5,
              exclusif: true,
              immediat: true,
              grille: [{ jour: 0, n: 1 }],
            },
          },
          { type: 'projet', projet: 'streaming', etat: `Exclusif avec ${d.nom}` },
        ],
      },
      {
        libelle: `Accord non exclusif : ${partage} M$/an sur 4 ans`,
        detail: 'Les matchs passent aussi sur les chaînes locales.',
        effets: { audience: 1.5, mondial: 1.5 },
        revenusFuturs: partage,
        actions: [
          {
            type: 'tv',
            tv: { op: 'signer', marche: 'us', contrat: 'us-d', lot, diffuseur: d.id, montant: partage, annees: 4, immediat: true, grille: [{ jour: 0, n: 1 }] },
          },
          { type: 'projet', projet: 'streaming', etat: `Partenariat avec ${d.nom}` },
        ],
      },
      { libelle: 'Refuser : on reste fidèle aux diffuseurs historiques', effets: { proprios: -1, audience: 0.5 } },
    ],
  };
}
