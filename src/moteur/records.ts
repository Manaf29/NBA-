// Records : sur un match (ligue et records perso de chaque joueur), sur une saison (moyennes), sur une carrière
// (totaux) et en titres. Les records sur un match sont tenus à jour après chaque rencontre, puisque les feuilles
// de match des saisons passées ne sont pas gardées ; les autres se calculent à partir des carrières archivées.

import { publier } from './actualites';
import { moyennes } from './stats';
import type { Ligue } from './saison';
import type { TypeAward } from './awards';
import type { LigneStats, PhaseMatch, ResultatMatch } from './types';

export type CatRecord = 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'tpm';

export const CATS_RECORD: { cle: CatRecord; nom: string; court: string }[] = [
  { cle: 'pts', nom: 'Points', court: 'pts' },
  { cle: 'reb', nom: 'Rebonds', court: 'reb' },
  { cle: 'ast', nom: 'Passes décisives', court: 'pas' },
  { cle: 'stl', nom: 'Interceptions', court: 'int' },
  { cle: 'blk', nom: 'Contres', court: 'ctr' },
  { cle: 'tpm', nom: 'Paniers à 3 pts', court: '3 pts' },
];

/** Une performance sur un match. */
export interface PerfMatch {
  joueurId: string;
  nom: string;
  equipeId: string;
  adversaire: string;
  valeur: number;
  saison: number;
  jour: number;
  phase: PhaseMatch;
  matchId: string;
}

/** Une performance d'équipe sur un match (points marqués, écart). */
export interface PerfEquipe {
  equipeId: string;
  adversaire: string;
  valeur: number;
  /** score final, côté de l'équipe d'abord (ex. « 148-121 ») */
  score: string;
  saison: number;
  jour: number;
  phase: PhaseMatch;
  matchId: string;
}

export type CatEquipeMatch = 'pts' | 'ecart';

/** Saison régulière (play-in compris) ou playoffs : les records sont tenus séparément. */
export type PhaseRecords = 'saison' | 'playoffs';

/** Records sur un match d'une phase (saison régulière ou playoffs). */
export interface TableMatchs {
  match: Record<CatRecord, PerfMatch[]>;
  parEquipe: Record<string, Partial<Record<CatRecord, PerfMatch[]>>>;
  equipes: Record<CatEquipeMatch, PerfEquipe[]>;
  equipesParFranchise: Record<string, Partial<Record<CatEquipeMatch, PerfEquipe[]>>>;
  perso: Record<string, Partial<Record<CatRecord, PerfMatch>>>;
}

export interface Records extends TableMatchs {
  /** version de la structure (on reconstruit les records d'une version plus ancienne) */
  v?: number;
  /** records des playoffs (la racine garde la saison régulière et le play-in) */
  po?: TableMatchs;
  /** les 10 meilleures performances de la ligue sur un match, par catégorie */
  match: Record<CatRecord, PerfMatch[]>;
  /** les 5 meilleures performances sur un match pour chaque franchise */
  parEquipe: Record<string, Partial<Record<CatRecord, PerfMatch[]>>>;
  /** les 10 meilleurs matchs d'équipe de la ligue (points marqués, plus large victoire) */
  equipes: Record<CatEquipeMatch, PerfEquipe[]>;
  /** les 5 meilleurs matchs d'équipe de chaque franchise */
  equipesParFranchise: Record<string, Partial<Record<CatEquipeMatch, PerfEquipe[]>>>;
  /** record perso de chaque joueur sur un match, par catégorie */
  perso: Record<string, Partial<Record<CatRecord, PerfMatch>>>;
  /** saison à partir de laquelle les matchs sont suivis */
  depuis: number;
  /** matchs déjà comptés de la saison en cours (pour ne jamais compter deux fois) */
  vus?: { saison: number; ids: string[] };
}

export const TAILLE_TOP = 10;
const TAILLE_FRANCHISE = 5;
const VERSION_RECORDS = 3;

/** Insère dans un top trié (du plus grand au plus petit) ; renvoie vrai si l'élément y entre. */
function inserer<T extends { valeur: number; saison: number; jour: number }>(top: T[], p: T, taille: number): boolean {
  if (top.length >= taille && p.valeur <= top[top.length - 1].valeur) return false;
  top.push(p);
  top.sort((a, b) => b.valeur - a.valeur || a.saison - b.saison || a.jour - b.jour);
  top.length = Math.min(top.length, taille);
  return top.includes(p);
}

function valeur(l: LigneStats, c: CatRecord): number {
  return c === 'reb' ? l.oreb + l.dreb : l[c];
}

function videTable(): TableMatchs {
  return {
    match: { pts: [], reb: [], ast: [], stl: [], blk: [], tpm: [] },
    parEquipe: {},
    equipes: { pts: [], ecart: [] },
    equipesParFranchise: {},
    perso: {},
  };
}

function vide(saison: number): Records {
  return { v: VERSION_RECORDS, ...videTable(), po: videTable(), depuis: saison };
}

/** Les records sur un match d'une phase. */
export function tableRecords(ligue: Ligue, phase: PhaseRecords): TableMatchs {
  const rec = recordsLigue(ligue);
  return phase === 'playoffs' ? (rec.po ??= videTable()) : rec;
}

/**
 * Version 2 → 3 : les records mélangeaient saison régulière et playoffs. Chaque performance connaît sa phase : on
 * range celles des playoffs à part, sans rien perdre de l'historique (les feuilles de match passées ne sont plus là).
 */
function separerPlayoffs(ligue: Ligue, rec: Records): void {
  const po = (rec.po = videTable());
  const estPO = (p: { phase: PhaseMatch }) => p.phase === 'playoffs';
  for (const c of CATS_RECORD) {
    po.match[c.cle] = rec.match[c.cle].filter(estPO);
    rec.match[c.cle] = rec.match[c.cle].filter((p) => !estPO(p));
  }
  for (const [eq, cats] of Object.entries(rec.parEquipe))
    for (const [c, l] of Object.entries(cats) as [CatRecord, PerfMatch[]][]) {
      (po.parEquipe[eq] ??= {})[c] = l.filter(estPO);
      cats[c] = l.filter((p) => !estPO(p));
    }
  for (const c of ['pts', 'ecart'] as CatEquipeMatch[]) {
    po.equipes[c] = rec.equipes[c].filter(estPO);
    rec.equipes[c] = rec.equipes[c].filter((p) => !estPO(p));
  }
  for (const [eq, cats] of Object.entries(rec.equipesParFranchise))
    for (const [c, l] of Object.entries(cats) as [CatEquipeMatch, PerfEquipe[]][]) {
      (po.equipesParFranchise[eq] ??= {})[c] = l.filter(estPO);
      cats[c] = l.filter((p) => !estPO(p));
    }
  for (const [id, cats] of Object.entries(rec.perso))
    for (const [c, p] of Object.entries(cats) as [CatRecord, PerfMatch][])
      if (estPO(p)) {
        (po.perso[id] ??= {})[c] = p;
        delete cats[c];
      }
  rec.v = VERSION_RECORDS;
  // Les tops mélangés ne gardaient que les 10 meilleures perfs : on recompte les matchs de playoffs de la saison en
  // cours (leurs feuilles de match sont encore là), sans doublon avec ceux déjà rangés.
  const enCours = (p: { saison: number }) => p.saison === ligue.saison;
  for (const c of CATS_RECORD) po.match[c.cle] = po.match[c.cle].filter((p) => !enCours(p));
  for (const cats of Object.values(po.parEquipe)) for (const c of Object.keys(cats) as CatRecord[]) cats[c] = cats[c]!.filter((p) => !enCours(p));
  for (const c of ['pts', 'ecart'] as CatEquipeMatch[]) po.equipes[c] = po.equipes[c].filter((p) => !enCours(p));
  for (const cats of Object.values(po.equipesParFranchise))
    for (const c of Object.keys(cats) as CatEquipeMatch[]) cats[c] = cats[c]!.filter((p) => !enCours(p));
  for (const cats of Object.values(po.perso)) for (const c of Object.keys(cats) as CatRecord[]) if (enCours(cats[c]!)) delete cats[c];
  for (const r of Object.values(ligue.resultats).sort((x, y) => x.jour - y.jour)) if (r.phase === 'playoffs') compter(ligue, rec, r, ligue.saison);
}

function nomDe(ligue: Ligue, id: string): string {
  return ligue.joueurs[id]?.nom ?? ligue.retraites.find((r) => r.joueurId === id)?.nom ?? '?';
}

/** Compte un match (saison régulière, play-in ou playoffs). Renvoie les records de la ligue battus. */
function compter(ligue: Ligue, racine: Records, r: ResultatMatch, saison: number): { p: PerfMatch; cat: CatRecord }[] {
  const rec: TableMatchs = r.phase === 'playoffs' ? (racine.po ??= videTable()) : racine;
  const battus: { p: PerfMatch; cat: CatRecord }[] = [];
  for (const l of r.box) {
    if (!l.sec) continue;
    const perso = (rec.perso[l.joueurId] ??= {});
    for (const { cle } of CATS_RECORD) {
      const v = valeur(l, cle);
      if (v <= 0) continue;
      const p: PerfMatch = {
        joueurId: l.joueurId,
        nom: nomDe(ligue, l.joueurId),
        equipeId: l.equipeId,
        adversaire: l.equipeId === r.domicile ? r.exterieur : r.domicile,
        valeur: v,
        saison,
        jour: r.jour,
        phase: r.phase,
        matchId: r.id,
      };
      if (!perso[cle] || v > perso[cle]!.valeur) perso[cle] = p;
      const top = rec.match[cle];
      const ancien = top[0]?.valeur ?? 0;
      if (inserer(top, p, TAILLE_TOP) && top[0] === p && v > ancien && ancien > 0) battus.push({ p, cat: cle });
      inserer(((rec.parEquipe[l.equipeId] ??= {})[cle] ??= []), p, TAILLE_FRANCHISE);
    }
  }
  // Matchs d'équipe : points marqués et écart à la victoire.
  for (const [eq, adv, pour, contre] of [
    [r.domicile, r.exterieur, r.scoreDom, r.scoreExt],
    [r.exterieur, r.domicile, r.scoreExt, r.scoreDom],
  ] as [string, string, number, number][]) {
    const base = { equipeId: eq, adversaire: adv, score: `${pour}-${contre}`, saison, jour: r.jour, phase: r.phase, matchId: r.id };
    const franchise = (rec.equipesParFranchise[eq] ??= {});
    inserer(rec.equipes.pts, { ...base, valeur: pour }, TAILLE_TOP);
    inserer((franchise.pts ??= []), { ...base, valeur: pour }, TAILLE_FRANCHISE);
    if (pour > contre) {
      inserer(rec.equipes.ecart, { ...base, valeur: pour - contre }, TAILLE_TOP);
      inserer((franchise.ecart ??= []), { ...base, valeur: pour - contre }, TAILLE_FRANCHISE);
    }
  }
  return battus;
}

/** Les records, initialisés avec les matchs déjà joués de la saison en cours (anciennes parties). */
export function recordsLigue(ligue: Ligue): Records {
  if (ligue.records?.v === 2) separerPlayoffs(ligue, ligue.records);
  if (!ligue.records || ligue.records.v !== VERSION_RECORDS) {
    const rec = vide(ligue.records?.depuis ?? ligue.saison);
    for (const r of Object.values(ligue.resultats).sort((a, b) => a.jour - b.jour)) {
      if (r.phase !== 'saison' && r.phase !== 'playin' && r.phase !== 'playoffs') continue;
      compter(ligue, rec, r, ligue.saison);
    }
    rec.vus = { saison: ligue.saison, ids: Object.keys(ligue.resultats) };
    ligue.records = rec;
  }
  return ligue.records;
}

/** Après chaque match officiel : met à jour les records et annonce un record de la ligue battu. */
export function enregistrerRecords(ligue: Ligue, r: ResultatMatch): void {
  if (r.phase !== 'saison' && r.phase !== 'playin' && r.phase !== 'playoffs') return;
  const rec = recordsLigue(ligue);
  if (!rec.vus || rec.vus.saison !== ligue.saison) rec.vus = { saison: ligue.saison, ids: [] };
  if (rec.vus.ids.includes(r.id)) return;
  rec.vus.ids.push(r.id);
  for (const { p, cat: cle } of compter(ligue, rec, r, ligue.saison)) {
    const cat = CATS_RECORD.find((c) => c.cle === cle)!;
    const po = p.phase === 'playoffs';
    publier(ligue, {
      type: 'evenement',
      titre: `Record ${po ? 'des playoffs' : 'de la ligue'} : ${p.valeur} ${cat.court} pour ${p.nom}`,
      texte: `${p.nom} signe la meilleure performance jamais vue sur un match${po ? ' de playoffs' : ''} en ${cat.nom.toLowerCase()} (${p.valeur}).`,
      equipes: [p.equipeId, p.adversaire],
      joueurs: [p.joueurId],
      importance: 3,
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Saisons et carrières (calculées à partir des carrières archivées et de la saison en cours)

export type CatSaison = 'pts' | 'reb' | 'ast' | 'stl' | 'blk' | 'tpm';

export interface LigneRecordSaison {
  joueurId: string;
  nom: string;
  equipeId: string;
  saison: number;
  valeur: number;
  mj: number;
}

/** Une saison d'un joueur, archivée ou en cours, ramenée au même format. */
interface SaisonJoueur {
  joueurId: string;
  equipeId: string;
  saison: number;
  mj: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  /** total de paniers à 3 pts (absent sur les plus vieilles archives) */
  tpm?: number;
  enCours?: boolean;
}

function toutesLesSaisons(ligue: Ligue, phase: PhaseRecords = 'saison'): SaisonJoueur[] {
  const res: SaisonJoueur[] = [];
  const po = phase === 'playoffs';
  for (const [id, lignes] of Object.entries(ligue.carrieres ?? {}))
    for (const l of lignes) {
      if (!po)
        res.push({ joueurId: id, equipeId: l.equipeId, saison: l.saison, mj: l.mj, pts: l.pts, reb: l.reb, ast: l.ast, stl: l.stl, blk: l.blk, tpm: l.tpm });
      // Playoffs : interceptions, contres et 3 pts ne sont archivés que depuis cette version (NaN = inconnu).
      else if (l.po?.mj)
        res.push({
          joueurId: id,
          equipeId: l.equipeId,
          saison: l.saison,
          mj: l.po.mj,
          pts: l.po.pts,
          reb: l.po.reb,
          ast: l.po.ast,
          stl: l.po.stl ?? NaN,
          blk: l.po.blk ?? NaN,
          tpm: l.po.tpm,
        });
    }
  const archivee = new Set(res.filter((s) => s.saison === ligue.saison).map((s) => s.joueurId));
  for (const s of Object.values(po ? ligue.stats.playoffs : ligue.stats.saison)) {
    if (!s.mj || archivee.has(s.joueurId)) continue;
    const m = moyennes(s);
    res.push({
      joueurId: s.joueurId,
      equipeId: s.equipeId,
      saison: ligue.saison,
      mj: s.mj,
      pts: m.pts,
      reb: m.reb,
      ast: m.ast,
      stl: m.stl,
      blk: m.blk,
      tpm: s.tpm,
      enCours: true,
    });
  }
  return res;
}

/** Meilleures saisons (moyennes par match ; total pour les paniers à 3 pts), avec un minimum de matchs joués. */
export function recordsSaison(ligue: Ligue, cat: CatSaison, n = TAILLE_TOP, equipeId?: string, phase: PhaseRecords = 'saison'): LigneRecordSaison[] {
  const toutes = toutesLesSaisons(ligue, phase);
  const saisons = equipeId ? toutes.filter((s) => s.equipeId === equipeId) : toutes;
  // Minimum : environ 70 % des matchs de la saison (la saison en cours compte à partir de ce qui a été joué).
  const maxMj: Record<number, number> = {};
  for (const s of toutes) maxMj[s.saison] = Math.max(maxMj[s.saison] ?? 0, s.mj);
  // La saison en cours n'entre qu'à mi-parcours : 11 matchs ne font pas un record sur une saison.
  const archivees = Object.entries(maxMj)
    .filter(([sa]) => Number(sa) !== ligue.saison)
    .map(([, m]) => m);
  const pleine = archivees.length ? Math.max(...archivees) : 82;
  // Playoffs : au moins 6 matchs dans le même parcours (un 1er tour vite perdu ne fait pas un record).
  const minMj = (s: SaisonJoueur) => (phase === 'playoffs' ? 6 : s.enCours ? Math.round(pleine * 0.5) : Math.max(20, Math.round((maxMj[s.saison] ?? 0) * 0.7)));
  return saisons
    .filter((s) => s.mj >= minMj(s) && (cat !== 'tpm' || s.tpm !== undefined) && !Number.isNaN(cat === 'tpm' ? 0 : s[cat]))
    .map((s) => ({
      joueurId: s.joueurId,
      nom: nomDe(ligue, s.joueurId),
      equipeId: s.equipeId,
      saison: s.saison,
      valeur: cat === 'tpm' ? s.tpm! : s[cat],
      mj: s.mj,
    }))
    .sort((a, b) => b.valeur - a.valeur)
    .slice(0, n);
}

export interface LigneRecordCarriere {
  joueurId: string;
  nom: string;
  valeur: number;
  mj: number;
  saisons: number;
}

/** Totaux en carrière (depuis le début de la partie), saison en cours comprise. */
export function recordsCarriere(ligue: Ligue, cat: CatSaison | 'mj', n = TAILLE_TOP, equipeId?: string, phase: PhaseRecords = 'saison'): LigneRecordCarriere[] {
  const tot: Record<string, LigneRecordCarriere> = {};
  for (const s of toutesLesSaisons(ligue, phase)) {
    if (equipeId && s.equipeId !== equipeId) continue;
    // Playoffs : une saison sans le détail (vieilles archives) ne compte pas dans les totaux de cette catégorie.
    if (cat !== 'mj' && (cat === 'tpm' ? s.tpm === undefined && phase === 'playoffs' : Number.isNaN(s[cat]))) continue;
    const t = (tot[s.joueurId] ??= { joueurId: s.joueurId, nom: nomDe(ligue, s.joueurId), valeur: 0, mj: 0, saisons: 0 });
    t.mj += s.mj;
    t.saisons++;
    t.valeur += cat === 'mj' ? s.mj : cat === 'tpm' ? (s.tpm ?? 0) : Math.round(s[cat] * s.mj);
  }
  return Object.values(tot)
    .sort((a, b) => b.valeur - a.valeur)
    .slice(0, n);
}

// ---------------------------------------------------------------------------------------------
// Saisons des équipes : victoires, défaites, points par match, séries

/** Points par match (marqués, encaissés) et plus longues séries d'une équipe sur une saison régulière. */
export function saisonEquipe(resultats: ResultatMatch[], equipeId: string): { pts?: number; contre?: number; serieV?: number; serieD?: number } {
  const matchs = resultats.filter((r) => r.phase === 'saison' && (r.domicile === equipeId || r.exterieur === equipeId)).sort((a, b) => a.jour - b.jour);
  if (!matchs.length) return {};
  let pour = 0;
  let contre = 0;
  let serie = 0;
  let serieV = 0;
  let serieD = 0;
  for (const r of matchs) {
    const dom = r.domicile === equipeId;
    const p = dom ? r.scoreDom : r.scoreExt;
    const c = dom ? r.scoreExt : r.scoreDom;
    pour += p;
    contre += c;
    serie = p > c ? Math.max(1, serie + 1) : Math.min(-1, serie - 1);
    serieV = Math.max(serieV, serie);
    serieD = Math.max(serieD, -serie);
  }
  const un = (x: number) => Math.round(x * 10) / 10;
  return { pts: un(pour / matchs.length), contre: un(contre / matchs.length), serieV, serieD };
}

export type CatSaisonEquipe = 'v' | 'd' | 'pts' | 'contre' | 'serieV' | 'serieD';

export const CATS_SAISON_EQUIPE: { cle: CatSaisonEquipe; nom: string; inverse?: boolean; unite: string }[] = [
  { cle: 'v', nom: 'Victoires sur une saison', unite: 'v' },
  { cle: 'd', nom: 'Défaites sur une saison', unite: 'd' },
  { cle: 'pts', nom: 'Points marqués par match', unite: 'pts' },
  { cle: 'contre', nom: 'Meilleure défense (points encaissés par match)', inverse: true, unite: 'pts' },
  { cle: 'serieV', nom: 'Plus longue série de victoires', unite: 'v' },
  { cle: 'serieD', nom: 'Plus longue série de défaites', unite: 'd' },
];

export interface LigneSaisonEquipe {
  equipeId: string;
  saison: number;
  valeur: number;
  v: number;
  d: number;
  enCours?: boolean;
}

/** Toutes les saisons d'équipe : archivées, plus la saison en cours (sauf pour les totaux de victoires et défaites). */
function saisonsEquipes(ligue: Ligue): (LigneSaisonEquipe & Record<CatSaisonEquipe, number | undefined>)[] {
  const res: (LigneSaisonEquipe & Record<CatSaisonEquipe, number | undefined>)[] = [];
  for (const b of ligue.bilansSaisons ?? [])
    for (const [id, x] of Object.entries(b.bilans))
      res.push({ equipeId: id, saison: b.saison, valeur: 0, v: x.v, d: x.d, pts: x.pts, contre: x.contre, serieV: x.serieV, serieD: x.serieD });
  if (!(ligue.bilansSaisons ?? []).some((b) => b.saison === ligue.saison)) {
    const resultats = Object.values(ligue.resultats);
    for (const e of ligue.equipes) {
      const s = saisonEquipe(resultats, e.id);
      const joues = resultats.filter((r) => r.phase === 'saison' && (r.domicile === e.id || r.exterieur === e.id));
      if (joues.length < 10) continue;
      const v = joues.filter((r) => (r.domicile === e.id ? r.scoreDom > r.scoreExt : r.scoreExt > r.scoreDom)).length;
      res.push({
        equipeId: e.id,
        saison: ligue.saison,
        valeur: 0,
        enCours: true,
        pts: s.pts,
        contre: s.contre,
        serieV: s.serieV,
        serieD: s.serieD,
        v,
        d: joues.length - v,
      });
    }
  }
  return res;
}

/** Meilleures saisons d'équipe dans une catégorie (de toute la ligue, ou d'une franchise). */
export function recordsSaisonEquipe(ligue: Ligue, cat: CatSaisonEquipe, n = TAILLE_TOP, equipeId?: string, pire = false): LigneSaisonEquipe[] {
  const info = CATS_SAISON_EQUIPE.find((c) => c.cle === cat)!;
  const bas = !!info.inverse !== pire;
  const toutes = saisonsEquipes(ligue);
  const pleine = Math.max(82 / 2, ...toutes.filter((s) => !s.enCours).map((s) => s.v + s.d)) || 82;
  return toutes
    .filter(
      (s) =>
        (!equipeId || s.equipeId === equipeId) &&
        s[cat] !== undefined &&
        // En cours : les séries comptent tout de suite, les points par match à mi-saison, les totaux jamais.
        !(s.enCours && (cat === 'v' || cat === 'd' || ((cat === 'pts' || cat === 'contre') && s.v + s.d < Math.round(pleine * 0.5)))),
    )
    .map((s) => ({ equipeId: s.equipeId, saison: s.saison, valeur: s[cat]!, v: s.v, d: s.d, enCours: s.enCours }))
    .sort((a, b) => (bas ? a.valeur - b.valeur : b.valeur - a.valeur) || a.saison - b.saison)
    .slice(0, n);
}

/** Nombre de participations aux playoffs et de titres d'une franchise depuis le début de la partie. */
export function bilanFranchise(ligue: Ligue, equipeId: string): { saisons: number; playoffs: number; titres: number; finales: number } {
  const archives = (ligue.bilansSaisons ?? []).map((b) => b.bilans[equipeId]).filter(Boolean);
  return {
    saisons: archives.length,
    playoffs: archives.filter((b) => b.resultat && b.resultat !== 'Pas de playoffs' && !b.resultat.startsWith('Play-in')).length,
    titres: ligue.palmares.filter((p) => p.champion === equipeId).length,
    finales: ligue.palmares.filter((p) => p.champion === equipeId || p.finaliste === equipeId).length,
  };
}

// ---------------------------------------------------------------------------------------------
// Titres

export interface LigneTitres {
  id: string;
  nom: string;
  titres: number;
  saisons: number[];
}

/** Équipes les plus titrées depuis le début de la partie. */
export function titresEquipes(ligue: Ligue): LigneTitres[] {
  const t: Record<string, LigneTitres> = {};
  for (const p of ligue.palmares) {
    const e = ligue.equipes.find((x) => x.id === p.champion);
    (t[p.champion] ??= { id: p.champion, nom: e ? `${e.ville} ${e.nom}` : p.champion, titres: 0, saisons: [] }).titres++;
    t[p.champion].saisons.push(p.saison);
  }
  return Object.values(t).sort((a, b) => b.titres - a.titres || a.nom.localeCompare(b.nom));
}

/** Joueurs avec le plus de bagues : un titre compte s'il a joué pour le champion cette saison-là. */
export function titresJoueurs(ligue: Ligue, n = TAILLE_TOP): LigneTitres[] {
  const champions = new Map(ligue.palmares.map((p) => [p.saison, p.champion]));
  const t: Record<string, LigneTitres> = {};
  for (const [id, lignes] of Object.entries(ligue.carrieres ?? {}))
    for (const l of lignes)
      if (champions.get(l.saison) === l.equipeId && !(t[id]?.saisons ?? []).includes(l.saison)) {
        (t[id] ??= { id, nom: nomDe(ligue, id), titres: 0, saisons: [] }).titres++;
        t[id].saisons.push(l.saison);
      }
  return Object.values(t)
    .sort((a, b) => b.titres - a.titres)
    .slice(0, n);
}

/** Joueurs les plus récompensés : MVP, DPOY… (vainqueur du vote) ou MVP des Finales (`finales`). */
export function tropheesJoueurs(ligue: Ligue, type: TypeAward | 'finales', n = 5): LigneTitres[] {
  const gagnants: { id: string; saison: number }[] =
    type === 'finales'
      ? ligue.palmares.filter((p) => p.mvpFinales).map((p) => ({ id: p.mvpFinales!, saison: p.saison }))
      : (ligue.awards ?? []).filter((a) => a.type === type && a.votes[0]).map((a) => ({ id: a.votes[0].id, saison: a.saison }));
  const t: Record<string, LigneTitres> = {};
  for (const g of gagnants) {
    (t[g.id] ??= { id: g.id, nom: nomDe(ligue, g.id), titres: 0, saisons: [] }).titres++;
    t[g.id].saisons.push(g.saison);
  }
  return Object.values(t)
    .sort((a, b) => b.titres - a.titres)
    .slice(0, n);
}

// ---------------------------------------------------------------------------------------------
// Records perso d'un joueur

export interface RecordsPerso {
  match: Partial<Record<CatRecord, PerfMatch>>;
  saison: Partial<Record<CatSaison, { valeur: number; saison: number }>>;
}

export function recordsPerso(ligue: Ligue, joueurId: string, phase: PhaseRecords = 'saison'): RecordsPerso {
  const match = tableRecords(ligue, phase).perso[joueurId] ?? {};
  const saison: RecordsPerso['saison'] = {};
  const minimum = (x: SaisonJoueur) => (phase === 'playoffs' ? 1 : x.enCours ? 1 : 10);
  for (const s of toutesLesSaisons(ligue, phase).filter((x) => x.joueurId === joueurId && x.mj >= minimum(x)))
    for (const c of ['pts', 'reb', 'ast', 'stl', 'blk', 'tpm'] as CatSaison[]) {
      const v = c === 'tpm' ? s.tpm : s[c];
      if (v !== undefined && !Number.isNaN(v) && (!saison[c] || v > saison[c]!.valeur)) saison[c] = { valeur: v, saison: s.saison };
    }
  return { match, saison };
}
