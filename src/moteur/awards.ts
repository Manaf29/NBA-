import { LIGUE } from './marque';
// Awards de fin de saison (cahier des charges, section 10). Ils récompensent la saison réalisée (stats et bilan),
// jamais la note générale. Environ 100 journalistes votent, chacun avec ses petites préférences : le meilleur
// dossier gagne le plus souvent, mais il y a de vrais débats. Le détail des votes est gardé.

import palmaresReels from '../data/palmares_reels.json';
import { saisonEquipe } from './records';
import { gmDe } from './reconversion';
import { classementConference, classementLigue } from './classement';
import { coachDe } from './coachsia';
import { ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import { matchsSaison, resultatEquipe, type BilanArchive, type Ligue } from './saison';
import { minimumMatchs, moyennes, type Moyennes } from './stats';
import type { Joueur, StatsCumul } from './types';

export type TypeAward = 'mvp' | 'dpoy' | 'roy' | 'mip' | 'sixieme' | 'coach' | 'gm' | 'allNba' | 'allDefense' | 'allRookie';

export const INFOS_AWARD: Record<TypeAward, { nom: string; court: string; critere: string }> = {
  sixieme: {
    nom: '6e homme de l’année',
    court: '6e homme',
    critere: 'Remplaçant (10 pts et 15 min au moins) qui apporte surtout des points, dans une équipe du top 10 de sa conférence (petit bonus pour le top 6).',
  },
  mip: {
    nom: 'Meilleure progression (MIP)',
    court: 'MIP',
    critere:
      'Progression sur un an : points (plus ils sont hauts, plus ils comptent), rebonds, passes, défense. Bonus pour une 1re sélection All-Star, petit poids du classement de l’équipe. Un joueur déjà à 23 pts n’est presque jamais élu.',
  },
  roy: { nom: 'Rookie de l’année', court: 'ROY', critere: 'Stats d’abord, petit plus pour un rookie qui porte une équipe du top 5.' },
  coach: { nom: 'Coach de l’année', court: 'Coach', critere: 'Top 8 de la ligue : surprise par rapport aux prévisions et domination.' },
  gm: { nom: 'GM de l’année', court: 'GM', critere: 'Gestion : recrues qui apportent, développement, draft, attentes remplies, puis bilan.' },
  dpoy: {
    nom: 'Défenseur de l’année (DPOY)',
    court: 'DPOY',
    critere: 'Impact réel (points encaissés avec et sans lui), contres, interceptions, rebonds, et une des meilleures défenses de la ligue.',
  },
  allRookie: { nom: 'All-Rookie', court: 'All-Rookie', critere: 'Les meilleurs rookies (2 équipes).' },
  allDefense: { nom: 'All-Defensive', court: 'All-Defensive', critere: 'Suit le classement du DPOY, 2 équipes (3 joueurs d’un même poste au plus).' },
  allNba: {
    nom: `All-${LIGUE}`,
    court: `All-${LIGUE}`,
    critere: 'Suit le classement du MVP, 3 équipes sans poste fixe : 2 ou 3 arrières, 2 ou 3 intérieurs, 2 pivots au plus.',
  },
  mvp: {
    nom: 'MVP',
    court: 'MVP',
    critere: 'Performance individuelle d’abord (les points pèsent un peu plus), bilan de l’équipe ensuite, bonus pour une saison historique.',
  },
};

/** Ordre de la cérémonie : du plus petit award jusqu'au MVP. */
// Le MVP juste après le DPOY : les équipes All-NBA suivent son classement, on le révèle donc avant les équipes.
export const ORDRE_CEREMONIE: TypeAward[] = ['sixieme', 'mip', 'roy', 'coach', 'gm', 'dpoy', 'mvp', 'allRookie', 'allDefense', 'allNba'];

export interface VoteAward {
  /** joueur (ou équipe pour coach et GM) */
  id: string;
  equipeId: string;
  nom: string;
  points: number;
  premiers: number;
  /** stats clés affichées */
  stats: string;
}

export interface EquipeAward {
  rang: number;
  ids: string[];
}

export interface ResultatAward {
  saison: number;
  type: TypeAward;
  votants: number;
  /** classement complet du vote (top 15) */
  votes: VoteAward[];
  /** équipes (All-NBA, All-Defensive, All-Rookie) */
  equipes?: EquipeAward[];
}

const NB_VOTANTS = 100;
const BAREMES: Partial<Record<TypeAward, number[]>> = { mvp: [10, 7, 5, 3, 1] };
const BAREME_COURT = [5, 3, 1];

const f1 = (x: number) => x.toFixed(1).replace('.', ',');
const pct = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;

/** Nom d'un coach ou d'un GM d'une équipe de l'IA (stable dans la partie). */
export function nomDirigeant(ligue: Ligue, equipeId: string, role: 'coach' | 'gm'): string {
  if (equipeId === ligue.equipeJoueur && ligue.coach) return ligue.coach.nom;
  if (role === 'coach') {
    const c = coachDe(ligue, equipeId);
    if (c) return c.nom;
  }
  if (role === 'gm') return gmDe(ligue, equipeId).nom;
  const rng = new Aleatoire((hacher(role + equipeId) ^ ligue.graine) >>> 0);
  const o = ORIGINES_US;
  return `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
}

/** Production individuelle par match (points, rebonds, passes, efficacité, interceptions, contres, pertes). */
export function production(m: Moyennes): number {
  const efficacite = (m.tsPct - 0.575) * m.pts * 1.5;
  // Un point marqué pèse plus qu'une passe décisive (1,2 contre 1), comme pour les votants réels.
  return 1.2 * m.pts + 0.9 * m.reb + m.ast + 2 * m.stl + 1.6 * m.blk - 1.6 * m.tov + efficacite;
}

/**
 * Dossier défensif : seulement ce qui se voit sur le terrain, jamais la note de défense. L'impact réel (points encaissés
 * par l'équipe avec lui / sans lui), contres, interceptions, rebonds défensifs, et la défense de l'équipe (le DPOY vient
 * d'une des meilleures défenses, sans que toute l'équipe en profite trop).
 */
function scoreDefense(m: Moyennes, defEquipe: number, onOff: number | null): number {
  return m.stl * 2.1 + m.blk * 1.8 + m.dreb * 0.25 + (onOff ?? 0) * 0.7 + defEquipe * 0.6 + m.min * 0.05;
}

function texteStats(m: Moyennes): string {
  return `${f1(m.pts)} pts · ${f1(m.reb)} reb · ${f1(m.ast)} pd · ${pct(m.tsPct)} TS`;
}

function texteDefense(m: Moyennes): string {
  return `${f1(m.stl)} int · ${f1(m.blk)} ctr · ${f1(m.dreb)} rb déf`;
}

interface Candidat {
  id: string;
  equipeId: string;
  nom: string;
  score: number;
  stats: string;
  poste?: 'G' | 'F' | 'C';
}

/** Vote de 100 journalistes : chacun perçoit les dossiers avec un peu de bruit et ses préférences. */
function voter(rng: Aleatoire, candidats: Candidat[], bareme: number[], bruit: number, preference?: (c: Candidat, rngV: Aleatoire) => number): VoteAward[] {
  const pts: Record<string, { points: number; premiers: number }> = {};
  for (const c of candidats) pts[c.id] = { points: 0, premiers: 0 };
  const base = candidats.slice(0, 25);
  for (let v = 0; v < NB_VOTANTS; v++) {
    const perso = new Aleatoire(rng.entier(1, 2 ** 30));
    const tri = base.map((c) => ({ c, s: c.score * Math.exp(perso.normale(0, bruit)) * (preference ? preference(c, perso) : 1) })).sort((a, b) => b.s - a.s);
    tri.slice(0, bareme.length).forEach((x, i) => {
      pts[x.c.id].points += bareme[i];
      if (i === 0) pts[x.c.id].premiers++;
    });
  }
  return candidats
    .map((c) => ({ id: c.id, equipeId: c.equipeId, nom: c.nom, stats: c.stats, ...pts[c.id] }))
    .filter((v) => v.points > 0)
    .sort((a, b) => b.points - a.points || b.premiers - a.premiers)
    .slice(0, 15);
}

/** Équipes d'après un vote (au plus 3 joueurs d'un même poste par équipe) : chaque votant compose ses équipes. */
function voterEquipes(
  rng: Aleatoire,
  candidats: Candidat[],
  nbEquipes: number,
  bruit: number,
  parPoste: boolean,
): { votes: VoteAward[]; equipes: EquipeAward[] } {
  const bareme = [5, 3, 1].slice(0, nbEquipes);
  const pts: Record<string, { points: number; premiers: number }> = {};
  for (const c of candidats) pts[c.id] = { points: 0, premiers: 0 };
  // Sans postes fixes (comme la NBA depuis 2024), mais une équipe reste équilibrée : 2 ou 3 arrières,
  // 2 ou 3 joueurs du secteur intérieur (ailiers et pivots), et jamais plus de 2 pivots.
  const quotaOk = (pris: Record<'G' | 'F' | 'C', number>, poste: 'G' | 'F' | 'C') =>
    poste === 'G' ? pris.G < 3 : pris.F + pris.C < 3 && (poste === 'F' || pris.C < 2);
  const base = candidats.slice(0, 40);
  for (let v = 0; v < NB_VOTANTS; v++) {
    const perso = new Aleatoire(rng.entier(1, 2 ** 30));
    const tri = base.map((c) => ({ c, s: c.score * Math.exp(perso.normale(0, bruit)) })).sort((a, b) => b.s - a.s);
    for (let e = 0; e < nbEquipes; e++) {
      const pris = parPoste ? { G: 0, F: 0, C: 0 } : null;
      let n = 0;
      for (const x of tri) {
        if (n >= 5) break;
        if ((x as { pris?: boolean }).pris) continue;
        if (pris && !quotaOk(pris, x.c.poste!)) continue;
        (x as { pris?: boolean }).pris = true;
        if (pris) pris[x.c.poste!]++;
        n++;
        pts[x.c.id].points += bareme[e];
        if (e === 0) pts[x.c.id].premiers++;
      }
    }
  }
  const classes = candidats
    .map((c) => ({ c, ...pts[c.id] }))
    .filter((x) => x.points > 0)
    .sort((a, b) => b.points - a.points);
  // Composition finale : par points, en respectant les postes.
  const equipes: EquipeAward[] = [];
  const restants = [...classes];
  for (let e = 0; e < nbEquipes; e++) {
    const ids: string[] = [];
    const pris = { G: 0, F: 0, C: 0 };
    for (const x of [...restants]) {
      if (ids.length >= 5) break;
      if (parPoste && !quotaOk(pris, x.c.poste!)) continue;
      ids.push(x.c.id);
      pris[x.c.poste!]++;
      restants.splice(restants.indexOf(x), 1);
    }
    // Pas assez de candidats d'un secteur : on complète avec les suivants au classement.
    for (const x of [...restants]) {
      if (ids.length >= 5) break;
      ids.push(x.c.id);
      restants.splice(restants.indexOf(x), 1);
    }
    equipes.push({ rang: e + 1, ids });
  }
  const votes = classes
    .slice(0, 25)
    .map((x) => ({ id: x.c.id, equipeId: x.c.equipeId, nom: x.c.nom, stats: x.c.stats, points: x.points, premiers: x.premiers }));
  return { votes, equipes };
}

/**
 * Candidats ordonnés selon un vote déjà fait (MVP, DPOY, ROY), puis les autres selon leur dossier :
 * les équipes (All-NBA, All-Defensive, All-Rookie) suivent ainsi la même hiérarchie que le trophée.
 */
function selonVote(candidats: Candidat[], vote: VoteAward[]): Candidat[] {
  const parId = new Map(candidats.map((c) => [c.id, c]));
  const vus = new Set(vote.map((v) => v.id));
  const ordre = [...vote.map((v) => parId.get(v.id)!).filter(Boolean), ...candidats.filter((c) => !vus.has(c.id))];
  return ordre.map((c, i) => ({ ...c, score: Math.pow(0.96, i) }));
}

const posteGroupe = (p: Joueur['poste']): 'G' | 'F' | 'C' => (p === 'PG' || p === 'SG' ? 'G' : p === 'C' ? 'C' : 'F');

/** Calcule tous les awards de la saison qui vient de se terminer. */
export function calculerAwards(ligue: Ligue): ResultatAward[] {
  const rng = new Aleatoire((hacher('awards' + ligue.saison) ^ ligue.graine) >>> 0);
  const saison = ligue.saison;
  const classement = classementLigue(ligue.equipes, Object.values(ligue.resultats));
  const bilan = Object.fromEntries(classement.map((l) => [l.equipeId, l]));
  const nbMatchs = matchsSaison(ligue);
  const min = minimumMatchs(nbMatchs);
  // Défense d'équipe : points encaissés par match, comparés à la moyenne (positif = meilleure défense).
  const encaisses = classement.map((l) => l.ptsContre / Math.max(1, l.v + l.d));
  const moyEnc = encaisses.reduce((a, b) => a + b, 0) / Math.max(1, encaisses.length);
  const defEquipe = (id: string) => (bilan[id] ? moyEnc - bilan[id].ptsContre / Math.max(1, bilan[id].v + bilan[id].d) : 0);
  const pctEquipe = (id: string) => bilan[id]?.pct ?? 0.5;
  // Rang dans la conférence et dans la ligue.
  const rangConf: Record<string, number> = {};
  const rangLigue: Record<string, number> = {};
  classement.forEach((l, i) => (rangLigue[l.equipeId] = i + 1));
  for (const conf of new Set(ligue.equipes.map((e) => e.conference))) {
    classement.filter((l) => ligue.equipes.find((e) => e.id === l.equipeId)?.conference === conf).forEach((l, i) => (rangConf[l.equipeId] = i + 1));
  }
  // Impact défensif sur/hors terrain : points encaissés par 48 min quand il joue, comparés à quand il est sur le banc.
  const onOff = (s: StatsCumul): number | null => {
    const b = bilan[s.equipeId];
    if (s.pc === undefined || !b || s.sec < 600 * 60) return null;
    const secEquipe = (b.v + b.d) * 2880;
    const secSans = secEquipe - s.sec;
    if (secSans < 300 * 60) return null;
    const avec = s.pc / (s.sec / 2880);
    const sans = (b.ptsContre - s.pc) / (secSans / 2880);
    // Fiabilité selon le temps de jeu (un petit échantillon est très bruité).
    return (sans - avec) * Math.min(1, s.sec / (secEquipe * 0.55));
  };

  const lignes = Object.values(ligue.stats.saison)
    .map((s) => ({ s, m: moyennes(s), j: ligue.joueurs[s.joueurId] }))
    .filter((x) => x.j);
  const eligibles = lignes.filter((x) => x.m.mj >= min);
  const cand = (x: (typeof lignes)[number], score: number, stats = texteStats(x.m)): Candidat => ({
    id: x.j.id,
    equipeId: x.s.equipeId,
    nom: x.j.nom,
    score,
    stats,
    poste: posteGroupe(x.j.poste),
  });
  const tri = (l: Candidat[]) => l.filter((c) => c.score > 0).sort((a, b) => b.score - a.score);
  const res: ResultatAward[] = [];
  const ajouter = (type: TypeAward, votes: VoteAward[], equipes?: EquipeAward[]) =>
    res.push({ saison, type, votants: NB_VOTANTS, votes, ...(equipes ? { equipes } : {}) });

  // MVP : production × bilan de l'équipe, avec un bonus de « saison historique » (moyennes rarissimes dans une équipe du haut).
  const historique = (m: Moyennes, equipeId: string) => {
    let h = 0;
    if (m.pts >= 25 && m.reb >= 10 && m.ast >= 10)
      h = 0.22; // triple-double de moyenne
    else if (m.pts >= 33 && (m.reb >= 9 || m.ast >= 9)) h = 0.18;
    else if (m.pts >= 30 && m.reb + m.ast >= 18) h = 0.12;
    else if (m.pts >= 35) h = 0.1;
    const r = rangConf[equipeId] ?? 15;
    return r <= 4 ? h : r <= 6 ? h / 2 : 0;
  };
  // La performance individuelle d'abord ; le bilan compte (une équipe du haut, un vrai leader), sans écraser les stats :
  // un joueur à 32 points dans une équipe 5e reste dans la course face à un 23 points du leader.
  const facteurEquipe = (id: string) => {
    const r = rangConf[id] ?? 15;
    return (0.8 + 0.4 * pctEquipe(id)) * (r <= 6 ? 1 : r <= 10 ? 0.88 : 0.7);
  };
  // Les points pèsent un peu plus pour le MVP : à bilans proches, un joueur à 30 pts passe devant un joueur à 22 pts.
  const scoreMvp = (x: (typeof lignes)[number]) =>
    Math.pow(Math.max(0, production(x.m) + 0.3 * x.m.pts), 1.5) * facteurEquipe(x.s.equipeId) * Math.min(1, x.m.min / 30) * (1 + historique(x.m, x.s.equipeId));
  const mvp = tri(eligibles.map((x) => cand(x, scoreMvp(x))));
  // Certains votants pèsent un peu plus le bilan, d'autres les stats pures.
  const voteMvp = voter(rng, mvp, BAREMES.mvp!, 0.06, (c, r) => Math.pow(facteurEquipe(c.equipeId), r.normale(0, 0.6)));
  ajouter('mvp', voteMvp);
  // All-NBA : même hiérarchie que le vote MVP (les postes peuvent seulement décaler quelqu'un d'une équipe).
  ajouter('allNba', ...(Object.values(voterEquipes(rng, selonVote(mvp, voteMvp), 3, 0.015, true)) as [VoteAward[], EquipeAward[]]));

  // DPOY et All-Defensive.
  const dpoy = tri(
    eligibles.map((x) => {
      const io = onOff(x.s);
      return cand(
        x,
        scoreDefense(x.m, defEquipe(x.s.equipeId), io),
        texteDefense(x.m) + (io === null ? '' : ` · ${io >= 0 ? '−' : '+'}${f1(Math.abs(io))} pts encaissés/48 min avec lui`),
      );
    }),
  );
  const voteDpoy = voter(rng, dpoy, BAREME_COURT, 0.1);
  ajouter('dpoy', voteDpoy);
  // All-Defensive : même hiérarchie que le vote DPOY.
  ajouter('allDefense', ...(Object.values(voterEquipes(rng, selonVote(dpoy, voteDpoy), 2, 0.015, true)) as [VoteAward[], EquipeAward[]]));

  // Rookie de l'année et All-Rookie : les stats d'abord (points en tête), petit plus pour un rookie qui porte une équipe du top 5.
  const scoreRookie = (x: (typeof lignes)[number]) => {
    const r = rangConf[x.s.equipeId] ?? 15;
    const prod = production(x.m) + x.m.pts * 0.3;
    return prod * Math.min(1, x.m.min / 28) * (r <= 5 && x.m.min >= 24 ? 1.04 : 1);
  };
  const rookies = tri(lignes.filter((x) => x.j.rookie && x.m.mj >= Math.round(min * 0.6)).map((x) => cand(x, scoreRookie(x))));
  const voteRoy = voter(rng, rookies, BAREME_COURT, 0.07);
  ajouter('roy', voteRoy);
  ajouter('allRookie', ...(Object.values(voterEquipes(rng, selonVote(rookies, voteRoy), 2, 0.03, false)) as [VoteAward[], EquipeAward[]]));

  // 6e homme : un remplaçant (titulaire moins d'un match sur deux) qui apporte des points. Au moins 10 pts et 15 min,
  // dans une équipe du top 10 de sa conférence (play-in compris), avec un petit bonus pour le top 6. Les points pèsent
  // le plus ; rebonds et contres comptent, mais moins que dans les autres votes.
  const scoreSixieme = (m: Moyennes) => {
    const efficacite = (m.tsPct - 0.575) * m.pts * 1.5;
    return 1.5 * m.pts + 0.45 * m.reb + 0.8 * m.ast + m.stl + 0.8 * m.blk - m.tov + efficacite;
  };
  const sixieme = tri(
    eligibles
      .filter((x) => x.m.tit * 2 < x.m.mj && x.m.min >= 15 && x.m.pts >= 10 && (rangConf[x.s.equipeId] ?? 15) <= 10)
      // Dès 15 min, plus aucun malus de temps de jeu : 15 ou 22 minutes, c'est la même chance.
      .map((x) => cand(x, scoreSixieme(x.m) * ((rangConf[x.s.equipeId] ?? 15) <= 6 ? 1.08 : 1))),
  );
  ajouter('sixieme', voter(rng, sixieme, BAREME_COURT, 0.05));

  // MIP : progression par rapport à la saison précédente (historique, ou stats réelles de départ).
  const avant = (j: Joueur) => {
    const h = ligue.carrieres?.[j.id]?.filter((l) => l.saison < saison).at(-1);
    if (h) return { pts: h.pts, reb: h.reb, ast: h.ast, min: h.min, stl: h.stl, blk: h.blk };
    if (j.rookie) return null;
    return { pts: j.reference.pts, reb: j.reference.reb, ast: j.reference.pas, min: j.reference.min, stl: j.reference.int, blk: j.reference.ctr };
  };
  // Un point gagné haut vaut plus : passer de 15 à 25 pts est plus dur que de 5 à 15 (0,8 sous 12 pts, 1 de 12 à 18, 1,25 au-delà).
  const paliers = (x: number) => Math.min(x, 12) * 0.8 + Math.max(0, Math.min(x, 18) - 12) + Math.max(0, x - 18) * 1.25;
  // Le MIP récompense un joueur de rotation qui progresse, pas une star installée : jusqu'à 22 pts l'an dernier, aucune pénalité ;
  // dès 23 pts, le joueur ne garde que 10 % de son score, puis de moins en moins.
  const dejaStar = (pts: number) => (pts < 23 ? 1 : Math.max(0.02, 0.1 - (pts - 23) * 0.025));
  // Première sélection au All-Star cette saison (jamais All-Star avant, ni dans la réalité ni dans la partie) : +5 %.
  const reelsAs = palmaresReels as unknown as Record<string, { allStar?: number }>;
  const selectionne = (id: string, s: number) =>
    (ligue.allStar ?? []).some(
      (a) => a.saison === s && (['Est', 'Ouest'] as const).some((c) => a.selections[c].titulaires.includes(id) || a.selections[c].remplacants.includes(id)),
    );
  const premiereSelection = (id: string) =>
    selectionne(id, saison) && !(reelsAs[id]?.allStar ?? 0) && !(ligue.allStar ?? []).some((a) => a.saison < saison && selectionne(id, a.saison));
  // Le classement de l'équipe départage sans voler le trophée : ×1,08 dans le top 6, ×1 de 7 à 10, ×0,92 au-delà.
  const facteurMip = (id: string) => {
    const r = rangConf[id] ?? 15;
    return r <= 6 ? 1.08 : r <= 10 ? 1 : 0.92;
  };
  const mip = tri(
    eligibles
      .map((x) => {
        const a = avant(x.j);
        if (!a || x.j.rookie || x.m.min < 20) return null;
        const dPts = paliers(x.m.pts) - paliers(a.pts);
        const dRa = x.m.reb - a.reb + (x.m.ast - a.ast);
        const dDef = x.m.stl - (a.stl ?? x.m.stl) + (x.m.blk - (a.blk ?? x.m.blk));
        const gain = dPts + dRa * 0.47 + dDef * 1.2 + (x.m.tsPct - 0.56) * 6;
        const bonus = premiereSelection(x.j.id) ? 1.05 : 1;
        return cand(
          x,
          gain * dejaStar(a.pts) * Math.min(1, x.m.min / 28) * bonus * facteurMip(x.s.equipeId),
          `${f1(a.pts)} → ${f1(x.m.pts)} pts · ${f1(x.m.reb)} reb · ${f1(x.m.ast)} pd`,
        );
      })
      .filter((c): c is Candidat => !!c),
  );
  ajouter('mip', voter(rng, mip, BAREME_COURT, 0.12));

  // Coach de l'année : victoires comparées aux attentes des médias.
  const prev = ligue.previsions.find((p) => p.saison === saison);
  const attendu = (id: string) => {
    const conf = ligue.equipes.find((e) => e.id === id)!.conference;
    return prev?.classements[conf]?.find((c) => c.equipeId === id)?.victoires ?? nbMatchs / 2;
  };
  // Rang attendu dans la ligue d'après les prévisions.
  const rangAttendu: Record<string, number> = {};
  [...ligue.equipes].sort((a, b) => attendu(b.id) - attendu(a.id)).forEach((e, i) => (rangAttendu[e.id] = i + 1));
  // Coach de l'année : réservé au top 8 de la ligue. Mélange surprise (prévisions), entrée inattendue dans le top 8 et domination.
  const coachs = tri(
    ligue.equipes.map((e) => {
      const b = bilan[e.id];
      const surplus = b.v - attendu(e.id);
      const r = rangLigue[e.id] ?? 30;
      const domination = r === 1 ? 9 : r === 2 ? 4 : r <= 4 ? 2 : 0;
      const surprise = Math.max(0, surplus) * 0.9 + (rangAttendu[e.id] > 8 ? 5 : 0);
      return {
        id: e.id,
        equipeId: e.id,
        nom: nomDirigeant(ligue, e.id, 'coach'),
        score: r > 8 ? 0 : Math.max(0.1, 4 + surprise + domination + b.pct * 8 + Math.min(0, surplus) * 0.3),
        stats: `${b.v}-${b.d} (attendu : ${Math.round(attendu(e.id))} victoires)`,
      };
    }),
  );
  ajouter('coach', voter(rng, coachs, BAREME_COURT, 0.15));

  // GM de l'année : progression par rapport à la saison précédente, transactions, bilan.
  const precedent = ligue.bilansSaisons?.find((b) => b.saison === saison - 1)?.bilans;
  const arrivees = (id: string) =>
    ligue.transactions.filter((t) => t.saison === saison && t.equipeId === id && t.joueurId && ['trade', 'signature'].includes(t.type));
  // Apport des recrues de la saison (échanges et signatures) : leur production réelle sous ce maillot.
  const apport = (id: string) =>
    arrivees(id).reduce((t, a) => {
      const st = ligue.stats.saison[a.joueurId];
      return st && st.equipeId === id && st.mj >= 10 ? t + Math.max(0, production(moyennes(st)) - 8) * Math.min(1, st.mj / 40) : t;
    }, 0);
  // Développement des joueurs (progressions de l'été dernier) et réussite de la draft (rookies de l'équipe qui produisent).
  const evolPrec = ligue.evolutions.find((ev) => ev.saison === saison - 1)?.entrees ?? [];
  const developpement = (id: string) =>
    Math.min(6, evolPrec.filter((ev) => ev.equipeId === id).reduce((t, ev) => t + Math.max(0, ev.apres - ev.avant), 0) * 0.25);
  const draft = (id: string) =>
    Math.min(
      3,
      lignes.filter((x) => x.j.rookie && x.s.equipeId === id && x.m.mj >= 20).reduce((t, x) => t + Math.max(0, production(x.m) - 6) * 0.3, 0),
    );
  const gms = tri(
    ligue.equipes.map((e) => {
      const b = bilan[e.id];
      const avantV = precedent?.[e.id]?.v ?? attendu(e.id);
      const progression = b.v - avantV;
      return {
        id: e.id,
        equipeId: e.id,
        nom: nomDirigeant(ligue, e.id, 'gm'),
        // Gestion avant tout : recrues qui apportent, développement, draft, objectif atteint ; les victoires ne sont qu'une partie.
        score:
          Math.max(
            0.1,
            4 +
              Math.max(-4, Math.min(6, progression * 0.2)) +
              Math.max(-3, Math.min(4, (b.v - attendu(e.id)) * 0.15)) +
              (b.v >= attendu(e.id) ? 2.5 : 0) +
              Math.min(9, apport(e.id) * 0.45) +
              developpement(e.id) +
              draft(e.id) +
              b.pct * 3,
          ) *
          (0.3 + 1.2 * b.pct), // une équipe qui perd beaucoup reste rarement « la mieux gérée »
        stats: `${b.v}-${b.d} (${progression >= 0 ? '+' : ''}${Math.round(progression)} victoires)`,
      };
    }),
  );
  ajouter('gm', voter(rng, gms, BAREME_COURT, 0.15));
  return res;
}

// ---------- Historique de carrière ----------

export interface LigneCarriere {
  saison: number;
  equipeId: string;
  mj: number;
  tit: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgPct: number;
  tpPct: number;
  ftPct: number;
  /** paniers à 3 pts inscrits sur la saison (total) */
  tpm?: number;
  /** playoffs */
  po?: { mj: number; pts: number; reb: number; ast: number; stl?: number; blk?: number; tpm?: number };
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** Fin de saison : la ligne de stats de chaque joueur entre dans son historique (et les bilans des équipes). */
export function archiverSaison(ligue: Ligue): void {
  ligue.carrieres ??= {};
  for (const s of Object.values(ligue.stats.saison)) {
    if (!s.mj) continue;
    const m = moyennes(s);
    const p = ligue.stats.playoffs[s.joueurId];
    const pm = p && p.mj ? moyennes(p) : null;
    const l: LigneCarriere = {
      saison: ligue.saison,
      equipeId: s.equipeId,
      mj: m.mj,
      tit: m.tit,
      min: r1(m.min),
      pts: r1(m.pts),
      reb: r1(m.reb),
      ast: r1(m.ast),
      stl: r1(m.stl),
      blk: r1(m.blk),
      tov: r1(m.tov),
      fgPct: r3(m.fgPct),
      tpPct: r3(m.tpPct),
      ftPct: r3(m.ftPct),
      tpm: s.tpm,
      ...(pm ? { po: { mj: pm.mj, pts: r1(pm.pts), reb: r1(pm.reb), ast: r1(pm.ast), stl: r1(pm.stl), blk: r1(pm.blk), tpm: p.tpm } } : {}),
    };
    const liste = (ligue.carrieres[s.joueurId] ??= []);
    if (!liste.some((x) => x.saison === l.saison)) liste.push(l);
  }
  const resultats = Object.values(ligue.resultats);
  const rangs: Record<string, number> = {};
  const champDiv = new Set<string>();
  for (const conf of ['Est', 'Ouest'] as const) {
    const cl = classementConference(ligue.equipes, resultats, conf);
    cl.forEach((l) => (rangs[l.equipeId] = l.rang));
    const vus = new Set<string>();
    for (const l of cl) {
      const div = ligue.equipes.find((e) => e.id === l.equipeId)!.division;
      if (!vus.has(div)) {
        vus.add(div);
        champDiv.add(l.equipeId);
      }
    }
  }
  const bilans: Record<string, BilanArchive> = Object.fromEntries(
    classementLigue(ligue.equipes, resultats).map((l) => {
      const e = ligue.equipes.find((x) => x.id === l.equipeId)!;
      return [
        l.equipeId,
        {
          v: l.v,
          d: l.d,
          conference: e.conference,
          division: e.division,
          rang: rangs[l.equipeId],
          champDivision: champDiv.has(l.equipeId),
          resultat: resultatEquipe(ligue, l.equipeId),
          coach: nomDirigeant(ligue, l.equipeId, 'coach'),
          ...saisonEquipe(resultats, l.equipeId),
        },
      ];
    }),
  );
  ligue.bilansSaisons ??= [];
  if (!ligue.bilansSaisons.some((b) => b.saison === ligue.saison)) ligue.bilansSaisons.push({ saison: ligue.saison, bilans });
}

/**
 * Awards visibles : ceux de la saison qui vient de finir restent secrets jusqu'à la fin de la cérémonie (ou jusqu'à ce
 * que tu la passes), pour ne rien gâcher sur les fiches des joueurs.
 */
export function awardsPublies(ligue: Ligue): ResultatAward[] {
  const secret = ligue.phase === 'terminee' && (ligue.ceremonieVue ?? 0) < ligue.saison;
  return (ligue.awards ?? []).filter((a) => !(secret && a.saison === ligue.saison));
}

/** Palmarès d'un joueur (ou d'une équipe pour coach et GM) : chaque award où il figure dans le top 10. */
export function palmaresDe(ligue: Ligue, id: string): { saison: number; type: TypeAward; rang: number; equipe?: number }[] {
  const res: { saison: number; type: TypeAward; rang: number; equipe?: number }[] = [];
  for (const a of awardsPublies(ligue)) {
    if (a.equipes) {
      const e = a.equipes.find((x) => x.ids.includes(id));
      if (e) res.push({ saison: a.saison, type: a.type, rang: e.rang, equipe: e.rang });
      continue;
    }
    const i = a.votes.findIndex((v) => v.id === id);
    if (i >= 0 && i < 10) res.push({ saison: a.saison, type: a.type, rang: i + 1 });
  }
  return res.sort((a, b) => b.saison - a.saison || a.rang - b.rang);
}
