import { LIGUE } from './marque';
// Hall of Fame (cahier des charges, section 11) : intronisations chaque année. Un joueur devient éligible
// 3 saisons après sa retraite. Les votants regardent tout le palmarès : celui d'avant la partie (vrai palmarès
// des joueurs réels, fichier src/data/palmares_reels.json) et celui gagné dans la partie (MVP, titres, All-NBA,
// All-Star, DPOY, ROY…). Il faut 75 % des voix ; un candidat reste sur le bulletin 10 ans.

import palmaresJson from '../data/palmares_reels.json';
import { selectionsAllStar } from './allstar';
import type { Ligue } from './saison';

export interface PalmaresComplet {
  mvp: number;
  titres: number;
  mvpFinales: number;
  allNba: number;
  allStar: number;
  dpoy: number;
  roy: number;
  /** points marqués dans la partie (saison régulière) */
  points: number;
  saisons: number;
}

export interface Intronise {
  saison: number;
  joueurId: string;
  nom: string;
  pct: number;
  resume: string;
  equipeId: string;
}

export interface Scrutin {
  saison: number;
  candidats: { joueurId: string; nom: string; pct: number; elu: boolean; annee: number }[];
}

type Reel = Partial<Record<'mvp' | 'titres' | 'allNba' | 'allStar' | 'dpoy' | 'roy', number>>;
const REELS = palmaresJson as unknown as Record<string, Reel>;

export const ATTENTE_HOF = 3;
export const SEUIL_HOF = 75;

/** Palmarès complet d'un joueur : réel (avant la partie) + gagné dans la partie. */
export function palmaresComplet(ligue: Ligue, id: string): PalmaresComplet {
  const r = REELS[id] ?? {};
  const aw = (ligue.awards ?? []).filter((a) => a.votes[0]?.id === id || a.equipes?.some((e) => e.ids.includes(id)));
  const gagne = (t: string) => aw.filter((a) => a.type === t && !a.equipes && a.votes[0]?.id === id).length;
  const carriere = ligue.carrieres?.[id] ?? [];
  const titres = ligue.palmares.filter((p) => carriere.some((l) => l.saison === p.saison && l.equipeId === p.champion && l.po)).length;
  return {
    mvp: (r.mvp ?? 0) + gagne('mvp'),
    titres: (r.titres ?? 0) + titres,
    mvpFinales: ligue.palmares.filter((p) => p.mvpFinales === id).length,
    allNba: (r.allNba ?? 0) + aw.filter((a) => a.type === 'allNba' && a.equipes?.some((e) => e.ids.includes(id))).length,
    allStar: (r.allStar ?? 0) + selectionsAllStar(ligue, id),
    dpoy: (r.dpoy ?? 0) + gagne('dpoy'),
    roy: (r.roy ?? 0) + gagne('roy'),
    points: Math.round(carriere.reduce((s, l) => s + l.pts * l.mj, 0)),
    saisons: carriere.length,
  };
}

export function scoreHof(p: PalmaresComplet): number {
  return p.mvp * 15 + p.titres * 5 + p.mvpFinales * 4 + p.allNba * 4 + p.allStar * 2.5 + p.dpoy * 4 + p.roy * 2 + p.points / 2500;
}

export function resumePalmares(p: PalmaresComplet): string {
  const t: string[] = [];
  const ajout = (n: number, un: string, plusieurs = un) => n > 0 && t.push(`${n} ${n > 1 ? plusieurs : un}`);
  ajout(p.mvp, 'MVP');
  ajout(p.titres, 'titre', 'titres');
  ajout(p.mvpFinales, 'MVP des Finales');
  ajout(p.dpoy, 'DPOY');
  ajout(p.allNba, `All-${LIGUE}`);
  ajout(p.allStar, 'All-Star');
  ajout(p.roy, 'ROY');
  return t.join(' · ') || 'Une belle carrière';
}

/** Intronisations de l'année (appelé à chaque intersaison). */
export function intronisations(ligue: Ligue): Scrutin {
  ligue.hallOfFame ??= [];
  const deja = new Set(ligue.hallOfFame.map((h) => h.joueurId));
  const candidats = ligue.retraites
    .filter((r) => !deja.has(r.joueurId) && ligue.saison - r.saison >= ATTENTE_HOF && ligue.saison - r.saison < ATTENTE_HOF + 10)
    .map((r) => {
      const p = palmaresComplet(ligue, r.joueurId);
      const annee = ligue.saison - r.saison - ATTENTE_HOF + 1;
      // Un peu plus de voix chaque année passée sur le bulletin.
      const pct = Math.min(99, Math.round(20 + scoreHof(p) * 1.3 + (annee - 1) * 2.5));
      return { r, p, pct, annee };
    })
    .filter((c) => c.pct >= 25)
    .sort((a, b) => b.pct - a.pct);
  const elus = candidats.filter((c) => c.pct >= SEUIL_HOF).slice(0, 6);
  for (const c of elus) {
    const carriere = ligue.carrieres?.[c.r.joueurId] ?? [];
    const parEquipe: Record<string, number> = {};
    for (const l of carriere) parEquipe[l.equipeId] = (parEquipe[l.equipeId] ?? 0) + l.mj;
    const equipeId = Object.entries(parEquipe).sort((a, b) => b[1] - a[1])[0]?.[0] ?? c.r.equipeId;
    ligue.hallOfFame.push({ saison: ligue.saison, joueurId: c.r.joueurId, nom: c.r.nom, pct: c.pct, resume: resumePalmares(c.p), equipeId });
  }
  const scrutin: Scrutin = {
    saison: ligue.saison,
    candidats: candidats.slice(0, 12).map((c) => ({ joueurId: c.r.joueurId, nom: c.r.nom, pct: c.pct, elu: elus.includes(c), annee: c.annee })),
  };
  ligue.scrutinsHof = [...(ligue.scrutinsHof ?? []).filter((s) => s.saison !== ligue.saison), scrutin].slice(-10);
  return scrutin;
}
