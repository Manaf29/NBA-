// Palmarès d'un joueur regroupé : chaque récompense une seule fois, avec le nombre et les années
// (« 2× MVP : 2028, 2030 »). Seules les vraies récompenses comptent (pas les places dans les votes).

import palmaresJson from '../data/palmares_reels.json';
import { awardsPublies, INFOS_AWARD, type LigneCarriere, type TypeAward } from './awards';
import type { Conference } from './types';
import type { Ligue } from './saison';

export interface GroupePalmares {
  cle: string;
  icone: string;
  libelle: string;
  /** détails (années, mois…), du plus récent au plus ancien */
  details: string[];
  /** importance pour le tri (plus petit = plus prestigieux) */
  ordre: number;
}

export interface PalmaresJoueur {
  groupes: GroupePalmares[];
  /** joueur de la semaine : discret (affiché à la demande) */
  semaines: string[];
  /** palmarès réel avant la partie (joueurs actuels) */
  avantPartie: { libelle: string; n: number }[];
}

type Reel = Partial<Record<'mvp' | 'titres' | 'allNba' | 'allStar' | 'dpoy' | 'roy', number>>;
const REELS = palmaresJson as unknown as Record<string, Reel>;
const LIBELLE_REEL: Record<keyof Reel, string> = {
  titres: 'champion NBA',
  mvp: 'MVP',
  dpoy: 'DPOY',
  roy: 'Rookie de l’année',
  allNba: 'All-NBA',
  allStar: 'All-Star',
};

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** Saison au format court « 2027 » pour 2026-27 (comme on dit « MVP 2027 »). */
const annee = (saison: number) => String(saison);

/** Mois (et année civile) d'un jour de la saison : « nov. 2026 ». */
export function moisDuJour(ligue: Ligue, saison: number, jour: number): string {
  const debut = saison === ligue.saison ? ligue.dateDebut : `${saison - 1}-10-20`;
  const d = new Date(`${debut}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jour);
  return `${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function semaineDuJour(ligue: Ligue, saison: number, jour: number): string {
  const debut = saison === ligue.saison ? ligue.dateDebut : `${saison - 1}-10-20`;
  const d = new Date(`${debut}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + jour);
  return `${d.getUTCDate()} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const ORDRE_AWARD: Partial<Record<TypeAward, { ordre: number; icone: string }>> = {
  mvp: { ordre: 3, icone: '🏅' },
  dpoy: { ordre: 5, icone: '🛡️' },
  roy: { ordre: 8, icone: '🌱' },
  sixieme: { ordre: 9, icone: '🔄' },
  mip: { ordre: 10, icone: '📈' },
};

export function palmaresJoueur(ligue: Ligue, id: string): PalmaresJoueur {
  const groupes = new Map<string, GroupePalmares>();
  const ajouter = (cle: string, icone: string, libelle: string, ordre: number, detail: string) => {
    const g = groupes.get(cle) ?? { cle, icone, libelle, details: [], ordre };
    g.details.push(detail);
    groupes.set(cle, g);
  };

  // Titres et MVP des Finales.
  for (const p of [...ligue.palmares].sort((a, b) => b.saison - a.saison)) {
    const champion = ligue.carrieres?.[id]?.some((l) => l.saison === p.saison && l.equipeId === p.champion && l.po);
    if (champion) ajouter('titre', '🏆', 'Champion NBA', 1, annee(p.saison));
    if (p.mvpFinales === id) ajouter('mvpFinales', '🏆', 'MVP des Finales', 2, annee(p.saison));
    for (const [conf, mvp] of Object.entries(p.mvpConference ?? {}))
      if (mvp === id) ajouter('mvpConference', '🥇', 'MVP des finales de conférence', 3, `${annee(p.saison)} (${conf})`);
  }

  // Awards de fin de saison : seulement les vainqueurs, et les équipes (All-NBA…) par rang.
  for (const a of [...awardsPublies(ligue)].sort((x, y) => y.saison - x.saison)) {
    if (a.equipes) {
      const e = a.equipes.find((x) => x.ids.includes(id));
      if (!e) continue;
      const base = a.type === 'allNba' ? 4 : a.type === 'allDefense' ? 6 : 11;
      ajouter(
        `${a.type}-${e.rang}`,
        a.type === 'allDefense' ? '🛡️' : '⭐',
        `${INFOS_AWARD[a.type].nom} · ${e.rang === 1 ? '1re' : `${e.rang}e`} équipe`,
        base + e.rang / 10,
        annee(a.saison),
      );
      continue;
    }
    const info = ORDRE_AWARD[a.type];
    if (!info) continue;
    const rang = a.votes.findIndex((v) => v.id === id) + 1;
    if (rang === 1) ajouter(a.type, info.icone, INFOS_AWARD[a.type].nom, info.ordre, annee(a.saison));
    // Top 5 des votes (sans le titre) : « 3e » de l'année, comme dans un vrai palmarès.
    else if (rang >= 2 && rang <= 5)
      ajouter(`${a.type}-top5`, info.icone, `Top 5 ${INFOS_AWARD[a.type].court}`, 15 + info.ordre / 100, `${annee(a.saison)} (${rang}e)`);
  }

  // Leaders statistiques des saisons terminées : top 5 aux points, rebonds et passes ; seulement le 1er ailleurs.
  for (const t of titresStatistiques(ligue, id)) ajouter(t.cle, t.icone, t.libelle, t.ordre, t.detail);

  // All-Star et week-end.
  for (const a of [...(ligue.allStar ?? [])].sort((x, y) => y.saison - x.saison)) {
    const selec = (['Est', 'Ouest'] as Conference[]).some(
      (c) => a.selections[c].titulaires.includes(id) || a.selections[c].remplacants.includes(id) || a.selections[c].remplacesBlesses.includes(id),
    );
    if (selec) ajouter('allStar', '⭐', 'All-Star', 4.5, annee(a.saison));
    if (a.match.mvp === id) ajouter('mvpAsg', '⭐', 'MVP du All-Star Game', 7, annee(a.saison));
    if (a.troisPoints.vainqueur === id) ajouter('3pts', '🎯', 'Vainqueur du concours à 3 points', 12, annee(a.saison));
    else if (a.troisPoints.tours[0]?.some((x) => x.id === id)) ajouter('3ptsPart', '🎯', 'Participant au concours à 3 points', 14.5, annee(a.saison));
    if (a.dunk.vainqueur === id) ajouter('dunk', '🚀', 'Vainqueur du concours de dunk', 12, annee(a.saison));
    else if (a.dunk.tours[0]?.some((x) => x.id === id)) ajouter('dunkPart', '🚀', 'Participant au concours de dunk', 14.5, annee(a.saison));
    // Rising Stars : le match des rookies contre les sophomores.
    if (a.rookies.mvp === id) ajouter('mvpRising', '🌟', 'MVP du Rising Stars', 7.5, annee(a.saison));
    const rising = a.rookies.boxA.some((l) => l.id === id) ? a.rookies.nomA : a.rookies.boxB.some((l) => l.id === id) ? a.rookies.nomB : null;
    if (rising) ajouter('rising', '🌟', 'Rising Stars (match des rookies)', 12.5, `${annee(a.saison)} (${rising.toLowerCase()})`);
  }

  // Récompenses mensuelles (affichées) et hebdomadaires (discrètes).
  const semaines: string[] = [];
  for (const r of [...ligue.recompenses].filter((x) => x.joueurId === id).sort((a, b) => b.saison - a.saison || b.jour - a.jour)) {
    if (r.type === 'semaine') semaines.push(`semaine du ${semaineDuJour(ligue, r.saison, r.debut)} (${r.conference})`);
    else if (r.type === 'mois') ajouter('mois', '📅', 'Joueur du mois', 13, `${moisDuJour(ligue, r.saison, r.debut)} (${r.conference})`);
    else ajouter('rookieMois', '📅', 'Rookie du mois', 14, `${moisDuJour(ligue, r.saison, r.debut)} (${r.conference})`);
  }

  const reel = REELS[id] ?? {};
  const avantPartie = (Object.keys(LIBELLE_REEL) as (keyof Reel)[]).filter((k) => (reel[k] ?? 0) > 0).map((k) => ({ libelle: LIBELLE_REEL[k], n: reel[k]! }));

  return { groupes: [...groupes.values()].sort((a, b) => a.ordre - b.ordre), semaines, avantPartie };
}

type CleStat = 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'tpm';
const STATS_TITRES: { cle: CleStat; top5: boolean; icone: string; premier: string; top: string; unite: string; total?: boolean }[] = [
  { cle: 'pts', top5: true, icone: '🏀', premier: 'Meilleur marqueur de la saison', top: 'Top 5 au scoring', unite: 'pts' },
  { cle: 'reb', top5: true, icone: '💪', premier: 'Meilleur rebondeur de la saison', top: 'Top 5 au rebond', unite: 'rbd' },
  { cle: 'ast', top5: true, icone: '🎯', premier: 'Meilleur passeur de la saison', top: 'Top 5 aux passes', unite: 'pd' },
  { cle: 'stl', top5: false, icone: '🖐️', premier: 'Meilleur intercepteur de la saison', top: '', unite: 'int' },
  { cle: 'blk', top5: false, icone: '🧱', premier: 'Meilleur contreur de la saison', top: '', unite: 'ctr' },
  { cle: 'tpm', top5: false, icone: '👌', premier: 'Meilleur tireur à 3 pts de la saison', top: '', unite: 'paniers à 3 pts', total: true },
];

/**
 * Classements statistiques des saisons terminées (moyennes, au moins 79 % des matchs ; total pour les 3 pts).
 * Points, rebonds, passes : on garde le top 5 ; interceptions, contres, 3 pts : seulement le 1er.
 */
function titresStatistiques(ligue: Ligue, id: string): { cle: string; icone: string; libelle: string; ordre: number; detail: string }[] {
  const mes = ligue.carrieres?.[id] ?? [];
  if (!mes.length) return [];
  const toutes = Object.entries(ligue.carrieres ?? {});
  const res: { cle: string; icone: string; libelle: string; ordre: number; detail: string }[] = [];
  for (const ligne of [...mes].sort((a, b) => b.saison - a.saison)) {
    const saison = ligne.saison;
    const lignes = toutes.map(([jid, ls]) => ({ jid, l: ls.find((x) => x.saison === saison) })).filter((x): x is { jid: string; l: LigneCarriere } => !!x.l);
    const mjMax = Math.max(...lignes.map((x) => x.l.mj));
    const qualifies = lignes.filter((x) => x.l.mj >= Math.ceil(mjMax * 0.79));
    for (const st of STATS_TITRES) {
      const base = st.total ? lignes.filter((x) => (x.l.tpm ?? 0) > 0) : qualifies;
      if (!base.some((x) => x.jid === id)) continue;
      const val = (l: LigneCarriere) => (st.total ? (l.tpm ?? 0) : l[st.cle as Exclude<CleStat, 'tpm'>]);
      const rang = base.filter((x) => val(x.l) > val(ligne)).length + 1;
      const v = st.total ? String(val(ligne)) : val(ligne).toFixed(1).replace('.', ',');
      if (rang === 1) res.push({ cle: `lead-${st.cle}`, icone: st.icone, libelle: st.premier, ordre: 12.2, detail: `${annee(saison)} (${v} ${st.unite})` });
      else if (st.top5 && rang <= 5)
        res.push({ cle: `top5-${st.cle}`, icone: st.icone, libelle: st.top, ordre: 15.5, detail: `${annee(saison)} (${rang}e, ${v} ${st.unite})` });
    }
  }
  return res;
}

const cacheAllStars = new WeakMap<Ligue, { cle: string; n: Map<string, number> }>();

/**
 * Nombre de sélections au All-Star de chaque joueur : son vrai palmarès avant la partie, plus ses sélections dans
 * la partie (la sélection de la saison en cours compte dès que les remplaçants sont annoncés).
 */
export function selectionsAllStar(ligue: Ligue): Map<string, number> {
  const prep = ligue.allStarPrep?.saison === ligue.saison ? ligue.allStarPrep : undefined;
  const cle = `${ligue.saison}-${ligue.allStar?.length ?? 0}-${prep?.remplacants ? 1 : 0}`;
  const c = cacheAllStars.get(ligue);
  if (c?.cle === cle) return c.n;
  const n = new Map<string, number>();
  for (const [id, r] of Object.entries(REELS)) if (r.allStar) n.set(id, r.allStar);
  const plus = (id: string) => n.set(id, (n.get(id) ?? 0) + 1);
  const saisons = new Set<number>();
  for (const a of ligue.allStar ?? []) {
    saisons.add(a.saison);
    for (const conf of ['Est', 'Ouest'] as Conference[]) [...a.selections[conf].titulaires, ...a.selections[conf].remplacants].forEach(plus);
  }
  if (prep?.remplacants && !saisons.has(prep.saison))
    for (const conf of ['Est', 'Ouest'] as Conference[]) [...(prep.titulaires?.[conf]?.ids ?? []), ...(prep.remplacants[conf] ?? [])].forEach(plus);
  cacheAllStars.set(ligue, { cle, n });
  return n;
}
