// Mode Commissaire : le calendrier de la saison. Le directeur du calendrier et des événements le construit et te le
// présente avant le coup d'envoi. Tu le regardes (back-to-backs, longs déplacements, dates clés), tu peux demander une
// autre version avec d'autres priorités, déplacer des matchs un par un, puis tu le valides. Sans validation au coup
// d'envoi, c'est sa version qui s'applique.

import { genererCalendrier, type ReglagesCalendrier } from './calendrier';
import { annulerEtranger, etrangerDe, programmerEtranger, villeParNom } from './etranger';
import { notifier } from './notifications';
import { Aleatoire, hacher } from './rng';
import type { Ligue, MatchCalendrier } from './saison';
import { directeurDe, siegeDe } from './siege';

export type PrioriteCalendrier = 'sante' | 'equilibre' | 'compact';
export type EtalementCalendrier = 'resserre' | 'normal' | 'etale';

export const LIBELLE_PRIORITE: Record<PrioriteCalendrier, string> = {
  sante: 'Santé des joueurs : le moins de back-to-backs possible',
  equilibre: 'Équilibré (comme d’habitude)',
  compact: 'Compact : plus de soirées chargées pour la télé, plus de back-to-backs',
};

export const LIBELLE_ETALEMENT: Record<EtalementCalendrier, string> = {
  resserre: 'Saison resserrée (fin plus tôt)',
  normal: 'Durée normale',
  etale: 'Saison étalée (plus de jours de repos)',
};

export interface EtatCalendrier {
  saison: number;
  valide: boolean;
  version: number;
  priorite: PrioriteCalendrier;
  etalement: EtalementCalendrier;
  /** matchs déplacés à la main */
  deplaces: number;
}

const B2B: Record<PrioriteCalendrier, number> = { sante: 0.8, equilibre: 0.55, compact: 0.3 };
const ETALEMENT: Record<EtalementCalendrier, number> = { resserre: 0.95, normal: 1, etale: 1.05 };

export function reglagesCalendrier(e: Pick<EtatCalendrier, 'priorite' | 'etalement'>): ReglagesCalendrier {
  return { b2b: B2B[e.priorite], etalement: ETALEMENT[e.etalement] };
}

export function calendrierSiege(ligue: Ligue): EtatCalendrier {
  const siege = siegeDe(ligue);
  const c = siege.calendrierSaison;
  if (c && c.saison === ligue.saison) return c;
  // Les priorités de la saison passée restent la commande par défaut au directeur.
  siege.calendrierSaison = {
    saison: ligue.saison,
    valide: false,
    version: 1,
    priorite: c?.priorite ?? 'equilibre',
    etalement: c?.etalement ?? 'normal',
    deplaces: 0,
  };
  return siege.calendrierSaison;
}

const regulier = (ligue: Ligue) => ligue.calendrier.filter((m) => m.phase === 'saison');
const saisonCommencee = (ligue: Ligue) => Object.values(ligue.resultats).some((r) => r.phase === 'saison');

export interface StatsEquipeCalendrier {
  id: string;
  matchs: number;
  b2b: number;
  /** quatre matchs en cinq soirs */
  quatreEnCinq: number;
  /** plus longue série de matchs à l'extérieur */
  deplacement: number;
  /** plus longue série à domicile */
  domicile: number;
}

export function statsCalendrier(ligue: Ligue): {
  equipes: StatsEquipeCalendrier[];
  premier: number;
  dernier: number;
  ouverture: MatchCalendrier[];
  joursDeMatch: number;
} {
  const reg = regulier(ligue);
  const equipes = ligue.equipes.map((e) => {
    const ms = reg.filter((m) => m.domicile === e.id || m.exterieur === e.id).sort((a, b) => a.jour - b.jour);
    let b2b = 0;
    let quatre = 0;
    let dep = 0;
    let dom = 0;
    let serieDep = 0;
    let serieDom = 0;
    ms.forEach((m, i) => {
      if (i > 0 && m.jour - ms[i - 1].jour === 1) b2b++;
      if (i >= 3 && m.jour - ms[i - 3].jour <= 4) quatre++;
      const ext = m.exterieur === e.id || !!m.lieu;
      serieDep = ext ? serieDep + 1 : 0;
      serieDom = ext ? 0 : serieDom + 1;
      dep = Math.max(dep, serieDep);
      dom = Math.max(dom, serieDom);
    });
    return { id: e.id, matchs: ms.length, b2b, quatreEnCinq: quatre, deplacement: dep, domicile: dom };
  });
  const jours = reg.map((m) => m.jour);
  const premier = Math.min(...jours);
  return {
    equipes,
    premier,
    dernier: Math.max(...jours),
    ouverture: reg.filter((m) => m.jour === premier),
    joursDeMatch: new Set(jours).size,
  };
}

/** Demander une autre version au directeur (seulement avant le premier match de la saison). */
export function nouvelleVersionCalendrier(ligue: Ligue, priorite: PrioriteCalendrier, etalement: EtalementCalendrier): string | null {
  const c = calendrierSiege(ligue);
  if (ligue.phase !== 'saison' || saisonCommencee(ligue)) return 'La saison a commencé : on ne refait plus tout le calendrier, on déplace des matchs.';
  if (c.valide) return 'Tu as déjà validé le calendrier.';
  // Les matchs à l'étranger déjà programmés sont reportés sur la nouvelle version.
  const e = etrangerDe(ligue);
  const etranger = e.matchs.map((m) => ({ ville: m.ville, dom: m.dom, ext: m.ext }));
  for (const m of [...e.matchs]) annulerEtranger(ligue, m.matchId);
  c.version++;
  c.priorite = priorite;
  c.etalement = etalement;
  const rng = new Aleatoire((hacher(`calendrier-${ligue.saison}-${c.version}`) ^ ligue.graine) >>> 0);
  const autres = ligue.calendrier.filter((m) => m.phase !== 'saison');
  const nouveau = genererCalendrier(ligue.equipes, rng, 0, ligue.reglages?.format ?? 'nba', reglagesCalendrier(c)).map((m) => ({
    ...m,
    id: `S${ligue.saison}v${c.version}-${m.id}`,
    phase: 'saison' as const,
  }));
  ligue.calendrier = [...autres, ...nouveau].sort((a, b) => a.jour - b.jour);
  c.deplaces = 0;
  const perdus: string[] = [];
  for (const x of etranger) {
    const ville = villeParNom(x.ville);
    if (!ville || programmerEtranger(ligue, ville.id, x.dom, x.ext)) perdus.push(x.ville);
  }
  return perdus.length ? `Nouvelle version prête. À reprogrammer : le match de ${perdus.join(', ')}.` : null;
}

/** Les jours où l'on peut déplacer un match (les deux équipes libres, pas de 3 matchs en 3 jours). */
export function joursPossibles(ligue: Ligue, matchId: string, ecart = 14): { jour: number; b2b: boolean }[] {
  const m = ligue.calendrier.find((x) => x.id === matchId);
  if (!m || m.phase !== 'saison' || ligue.resultats[matchId]) return [];
  const reg = regulier(ligue);
  const joursDeMatch = new Set(reg.map((x) => x.jour));
  const premier = Math.min(...reg.map((x) => x.jour));
  const dernier = Math.max(...reg.map((x) => x.jour));
  const joue = (id: string, j: number) => reg.some((x) => x.id !== matchId && x.jour === j && (x.domicile === id || x.exterieur === id));
  const res: { jour: number; b2b: boolean }[] = [];
  for (let j = Math.max(premier, ligue.jour + 1, m.jour - ecart); j <= Math.min(dernier, m.jour + ecart); j++) {
    if (j === m.jour || !joursDeMatch.has(j)) continue;
    const ids = [m.domicile, m.exterieur];
    if (ids.some((id) => joue(id, j))) continue;
    // Pas trois jours de suite.
    if (ids.some((id) => (joue(id, j - 1) && joue(id, j - 2)) || (joue(id, j + 1) && joue(id, j + 2)) || (joue(id, j - 1) && joue(id, j + 1)))) continue;
    res.push({ jour: j, b2b: ids.some((id) => joue(id, j - 1) || joue(id, j + 1)) });
  }
  return res;
}

export function deplacerMatch(ligue: Ligue, matchId: string, jour: number): string | null {
  const c = calendrierSiege(ligue);
  const m = ligue.calendrier.find((x) => x.id === matchId);
  if (!m) return 'Match introuvable.';
  if (m.lieu) return 'C’est un match à l’étranger : passe par la page des matchs à l’étranger.';
  if (!joursPossibles(ligue, matchId, 60).some((x) => x.jour === jour)) return 'Ce jour-là ne convient pas (équipe déjà prise, ou trois matchs de suite).';
  m.jour = jour;
  ligue.calendrier.sort((a, b) => a.jour - b.jour);
  c.deplaces++;
  return null;
}

/** Valider le calendrier : la NBPA juge le nombre de back-to-backs. */
export function validerCalendrier(ligue: Ligue, auto = false): string | null {
  const c = calendrierSiege(ligue);
  if (c.valide) return 'Déjà validé.';
  c.valide = true;
  const siege = siegeDe(ligue);
  const s = statsCalendrier(ligue);
  const b2b = s.equipes.reduce((t, e) => t + e.b2b, 0) / Math.max(1, s.equipes.length);
  // Référence : la version « équilibrée » du directeur (environ 21 back-to-backs par équipe).
  const effet = Math.max(-2, Math.min(2, (21 - b2b) * 0.4));
  siege.indicateurs.joueurs = Math.max(0, Math.min(100, siege.indicateurs.joueurs + effet));
  const dir = directeurDe(siege, 'evenements');
  notifier(ligue, {
    cat: 'siege',
    titre: auto ? '🗓️ Calendrier validé par défaut' : '🗓️ Calendrier validé',
    texte: `${auto ? `Sans décision de ta part, la version de ${dir.nom} s’applique. ` : ''}${b2b.toFixed(1).replace('.', ',')} back-to-backs par équipe en moyenne : ${
      effet >= 0.5 ? 'la NBPA salue l’effort.' : effet <= -0.5 ? 'la NBPA trouve le calendrier trop chargé.' : 'la NBPA ne dit rien.'
    }`,
    page: 'calendriersiege',
  });
  return null;
}

/** Au coup d'envoi (premier match joué) : la version du directeur s'applique si tu n'as rien validé. */
export function journeeCalendrier(ligue: Ligue): void {
  if (ligue.phase !== 'saison' || !saisonCommencee(ligue)) return;
  const c = calendrierSiege(ligue);
  if (!c.valide) validerCalendrier(ligue, true);
}
