// All-Star Weekend (cahier des charges, section 8) : vers la mi-février.
// - Titulaires : comme en NBA, vote des fans 50 %, des joueurs 25 %, des médias 25 % (classements combinés).
//   Les fans ajoutent la popularité ; joueurs, médias et coachs votent au mérite (stats + bilan de l'équipe).
// - Remplaçants : vote des coachs (stats + bilan).
// - Un coach par équipe All-Star (meilleur bilan de chaque conférence), un MVP du All-Star Game.
// - Match des rookies, concours à 3 points, concours de dunk.

import { nomDirigeant, production } from './awards';
import { classementLigue } from './classement';
import { Aleatoire, hacher } from './rng';
import { dernierJourSaison, type Ligue } from './saison';
import { moyennes, type Moyennes } from './stats';
import type { Conference, Joueur } from './types';
import { publier } from './actualites';
import { notifier } from './notifications';

export interface LigneAllStar {
  id: string;
  equipeId: string;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  tpm: number;
}

export interface MatchExhibition {
  nomA: string;
  nomB: string;
  scoreA: number;
  scoreB: number;
  boxA: LigneAllStar[];
  boxB: LigneAllStar[];
  mvp: string;
}

export interface SelectionConference {
  titulaires: string[];
  remplacants: string[];
  /** remplaçants désignés par le commissaire (blessés) */
  remplacesBlesses: string[];
  coach: { equipeId: string; nom: string };
  /** vote des fans (en voix), top 10 */
  votesFans: { id: string; voix: number }[];
  /** rang des titulaires dans chaque vote (fans, joueurs, médias) et score pondéré */
  detailVote?: DetailVote[];
}

/** Rang d'un joueur dans chaque vote (au sein de son secteur : arrières ou intérieurs) et score final (le plus bas gagne). */
export interface DetailVote {
  id: string;
  fans: number;
  joueurs: number;
  medias: number;
  score: number;
}

export interface ConcoursTirs {
  tours: { id: string; score: number }[][];
  vainqueur: string;
}

export interface ConcoursDunk {
  tours: { id: string; notes: number[]; dunks: string[] }[][];
  vainqueur: string;
}

export interface AllStar {
  saison: number;
  /** équipe dont la ville accueille le week-end */
  hote?: string;
  jour: number;
  selections: Record<Conference, SelectionConference>;
  rookies: MatchExhibition;
  troisPoints: ConcoursTirs;
  dunk: ConcoursDunk;
  match: MatchExhibition;
  /** où tu en es dans le week-end (on le vit épreuve par épreuve) */
  etape?: number;
}

/** Les annonces avant le week-end : titulaires (fans), puis remplaçants (coachs, dont ton vote). */
export interface PrepAllStar {
  saison: number;
  titulaires?: Record<Conference, { ids: string[]; votesFans: { id: string; voix: number }[]; detailVote?: DetailVote[] }>;
  remplacants?: Record<Conference, string[]>;
  /** ton vote de coach pour les remplaçants */
  voteMoi?: Record<Conference, string[]>;
}

export const NB_VOTE_COACH = 7;

const GRANDS_MARCHES = new Set(['LAL', 'LAC', 'NYK', 'BKN', 'GSW', 'MIA', 'CHI', 'BOS', 'PHI', 'DAL', 'HOU', 'TOR']);

/** Villes déjà attribuées dans la réalité (saison 2027 = 2026-27, All-Star en février 2027). */
const HOTES_CONNUS: Record<number, string> = { 2026: 'LAC', 2027: 'PHX' };

/**
 * Ville du All-Star Weekend d'une saison : choisie par le commissaire, une nouvelle ville chaque année
 * (pas une ville qui l'a eu dans les 10 dernières éditions).
 */
export function villeAllStar(ligue: Ligue, saison: number): string {
  // Une fois choisie, la ville d'une saison ne change plus (avant, le tirage dépendait de la graine du jour
  // et la ville changeait d'un jour à l'autre).
  const hotes = (ligue.hotesAllStar ??= {});
  const recents: string[] = [];
  let hote = '';
  for (let s = 2026; s <= saison; s++) {
    const ids = ligue.equipes.map((e) => e.id);
    const archive = ligue.allStar?.find((a) => a.saison === s)?.hote;
    hote = hotes[s] ?? archive ?? (HOTES_CONNUS[s] && ids.includes(HOTES_CONNUS[s]) ? HOTES_CONNUS[s] : '');
    if (!hote) {
      // Une seule ville par marché (pas les deux clubs de Los Angeles ou de New York à la suite).
      const villeDe = (id: string) => ligue.equipes.find((e) => e.id === id)?.ville;
      const possibles = ids.filter((id) => !recents.slice(-10).some((r) => villeDe(r) === villeDe(id))).sort();
      const rng = new Aleatoire((hacher('ville-allstar' + s) ^ ligue.graine) >>> 0);
      hote = possibles[rng.entier(0, possibles.length - 1)] ?? ids[0];
    }
    if (s >= ligue.saison - 1) hotes[s] = hote;
    recents.push(hote);
  }
  return hote;
}

/**
 * Jour du All-Star Game : au milieu de l'All-Star break (la plus longue série de jours sans match vers 55-85 % de la saison).
 * Anciens calendriers sans pause : vers 70 % de la saison régulière (après la trade deadline).
 */
export function jourAllStar(ligue: Ligue): number {
  const fin = dernierJourSaison(ligue);
  const jours = new Set(ligue.calendrier.filter((m) => m.phase === 'saison').map((m) => m.jour));
  let meilleur = { debut: -1, n: 0 };
  let courant = { debut: -1, n: 0 };
  for (let d = Math.round(fin * 0.55); d <= Math.round(fin * 0.85); d++) {
    if (jours.has(d)) {
      courant = { debut: -1, n: 0 };
      continue;
    }
    courant = courant.n ? { debut: courant.debut, n: courant.n + 1 } : { debut: d, n: 1 };
    if (courant.n > meilleur.n) meilleur = courant;
  }
  if (meilleur.n >= 4) return meilleur.debut + Math.min(3, meilleur.n - 2);
  return Math.round(fin * 0.7);
}

/** Vrai pendant l'All-Star break (aucun match de saison régulière ces jours-là). */
export function pendantPauseAllStar(ligue: Ligue): boolean {
  if (ligue.phase !== 'saison') return false;
  const j = jourAllStar(ligue);
  return ligue.jour >= j - 3 && ligue.jour <= j + 2 && !ligue.calendrier.some((m) => m.phase === 'saison' && m.jour === ligue.jour);
}

const estArriere = (j: Joueur) => j.poste === 'PG' || j.poste === 'SG';

/**
 * Absent du All-Star Weekend : seulement s'il ne sera pas rétabli le jour du match. Un joueur qui guérit ce jour-là
 * (les blessés sont rétablis en fin de journée) ou qui est simplement mis au repos par son équipe y va.
 */
export function absentAllStar(j: Joueur | undefined): boolean {
  return !!j?.blessure && j.blessure.nom !== 'Repos' && j.blessure.joursRestants > 1;
}

function lignes(ligue: Ligue) {
  return Object.values(ligue.stats.saison)
    .map((s) => ({ j: ligue.joueurs[s.joueurId], m: moyennes(s) }))
    .filter((x) => x.j && x.j.equipeId !== 'FA' && x.m.mj >= 10);
}

/** Nombre de sélections All-Star d'un joueur avant cette saison. */
export function selectionsAllStar(ligue: Ligue, id: string, avant = Infinity): number {
  return (ligue.allStar ?? []).filter(
    (a) =>
      a.saison < avant && (['Est', 'Ouest'] as Conference[]).some((c) => a.selections[c].titulaires.includes(id) || a.selections[c].remplacants.includes(id)),
  ).length;
}

/** Vote des fans : stats de la saison, notoriété (stats passées, sélections, grand marché) et un peu de passion. */
export function voteFans(ligue: Ligue, conf: Conference): { id: string; voix: number }[] {
  const rng = new Aleatoire((hacher('fans' + conf + ligue.saison) ^ ligue.graine) >>> 0);
  const bilans = Object.fromEntries(classementLigue(ligue.equipes, Object.values(ligue.resultats)).map((l) => [l.equipeId, l]));
  return lignes(ligue)
    .filter((x) => ligue.equipes.find((e) => e.id === x.j.equipeId)?.conference === conf)
    .map((x) => {
      // Les fans votent pour ceux qu'ils connaissent (notoriété), mais un joueur moins connu qui cartonne
      // (stats et bilan de son équipe) récolte autant de voix : la popularité ne double pas les voix à elle seule.
      const prod = production(x.m) * Math.min(1, x.m.min / 28);
      const equipe = bilans[x.j.equipeId];
      const collectif = equipe ? (equipe.pct - 0.5) * 8 : 0;
      const notoriete = Math.min(
        9,
        x.j.reference.pts * 0.25 + selectionsAllStar(ligue, x.j.id, ligue.saison) * 0.8 + (GRANDS_MARCHES.has(x.j.equipeId) ? 1.5 : 0),
      );
      const score = Math.max(0, prod + collectif + notoriete * 0.7) * Math.exp(rng.normale(0, 0.1));
      return { id: x.j.id, voix: Math.round(Math.pow(score, 1.7) * 2500) };
    })
    .sort((a, b) => b.voix - a.voix);
}

const prepCourante = (ligue: Ligue) => (ligue.allStarPrep?.saison === ligue.saison ? ligue.allStarPrep : undefined);

/**
 * Mérite pur (joueurs, médias, coachs) : la production de la saison, pondérée fortement par le bilan de l'équipe.
 * Pas de popularité : un joueur doit à la fois être remarquable individuellement et gagner.
 */
function merite(x: { j: Joueur; m: Moyennes }, pct: number): number {
  // Le scoring pèse en plus : un pivot à 11 points, même gros rebondeur dans une bonne équipe, n'est pas un All-Star.
  const remarquable = Math.sqrt(Math.min(1, x.m.pts / 20));
  return (production(x.m) + 0.6 * x.m.pts) * remarquable * Math.min(1, x.m.min / 28) * (0.45 + pct * 1.1);
}

/** Vote des joueurs ou des médias : au mérite, avec un peu de désaccord entre votants (plus chez les joueurs). */
function voteMerite(ligue: Ligue, conf: Conference, qui: 'joueurs' | 'medias'): string[] {
  const rng = new Aleatoire((hacher(qui + conf + ligue.saison) ^ ligue.graine) >>> 0);
  const pct = Object.fromEntries(classementLigue(ligue.equipes, Object.values(ligue.resultats)).map((l) => [l.equipeId, l.pct]));
  const bruit = qui === 'joueurs' ? 0.1 : 0.05;
  return lignes(ligue)
    .filter((x) => ligue.equipes.find((e) => e.id === x.j.equipeId)?.conference === conf)
    .map((x) => ({ id: x.j.id, s: merite(x, pct[x.j.equipeId] ?? 0.5) * Math.exp(rng.normale(0, bruit)) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.id);
}

/**
 * Titulaires, comme en NBA : dans chaque secteur (arrières, intérieurs), on classe les joueurs dans le vote des fans,
 * des joueurs et des médias ; score = 50 % rang fans + 25 % rang joueurs + 25 % rang médias (le plus bas gagne,
 * le vote des fans départage). 2 arrières et 3 intérieurs/ailiers.
 */
export function titulairesFans(ligue: Ligue, conf: Conference) {
  const fans = voteFans(ligue, conf);
  const votesJoueurs = voteMerite(ligue, conf, 'joueurs');
  const votesMedias = voteMerite(ligue, conf, 'medias');
  const detail: DetailVote[] = [];
  const ids: string[] = [];
  for (const [arr, nb] of [
    [true, 2],
    [false, 3],
  ] as const) {
    const secteur = (liste: string[]) => liste.filter((id) => estArriere(ligue.joueurs[id]) === arr);
    const rang = (liste: string[]) => Object.fromEntries(secteur(liste).map((id, i) => [id, i + 1]));
    const rf = rang(fans.map((f) => f.id));
    const rj = rang(votesJoueurs);
    const rm = rang(votesMedias);
    const n = Object.keys(rf).length + 1;
    const classes = Object.keys(rf)
      .map((id) => ({ id, fans: rf[id], joueurs: rj[id] ?? n, medias: rm[id] ?? n }))
      .map((d) => ({ ...d, score: d.fans * 0.5 + d.joueurs * 0.25 + d.medias * 0.25 }))
      .sort((a, b) => a.score - b.score || a.fans - b.fans);
    for (const d of classes.slice(0, nb)) {
      ids.push(d.id);
      detail.push(d);
    }
  }
  return { ids, votesFans: fans.slice(0, 10), detailVote: detail };
}

/** Classement des coachs (stats et bilan), ton vote compte comme celui d'un des 30 coachs. */
function classementCoachs(ligue: Ligue, conf: Conference, titulaires: string[]) {
  const pct = Object.fromEntries(classementLigue(ligue.equipes, Object.values(ligue.resultats)).map((l) => [l.equipeId, l]));
  const vote = prepCourante(ligue)?.voteMoi?.[conf] ?? [];
  return lignes(ligue)
    .filter((x) => ligue.equipes.find((e) => e.id === x.j.equipeId)?.conference === conf && !titulaires.includes(x.j.id))
    .map((x) => ({
      id: x.j.id,
      s: merite(x, pct[x.j.equipeId]?.pct ?? 0.5) * (vote.includes(x.j.id) ? 1.07 : 1),
    }))
    .sort((a, b) => b.s - a.s);
}

/**
 * Remplaçants : 2 arrières, 3 intérieurs, puis 2 jokers = les deux meilleurs restants, quel que soit leur poste
 * (un arrière écarté parce que les places d'arrières étaient prises reste candidat pour un joker).
 */
function remplacantsCoachs(ligue: Ligue, conf: Conference, titulaires: string[]): string[] {
  const classement = classementCoachs(ligue, conf, titulaires).map((c) => c.id);
  const pris = new Set<string>();
  for (const [arriere, nb] of [
    [true, 2],
    [false, 3],
  ] as const)
    for (const id of classement.filter((x) => estArriere(ligue.joueurs[x]) === arriere).slice(0, nb)) pris.add(id);
  for (const id of classement) {
    if (pris.size >= 7) break;
    pris.add(id);
  }
  return classement.filter((id) => pris.has(id));
}

/** Candidats proposés à ton vote de coach (les mieux placés de la conférence, hors titulaires). */
export function candidatsVoteCoach(ligue: Ligue, conf: Conference): string[] {
  const tit = prepCourante(ligue)?.titulaires?.[conf]?.ids ?? titulairesFans(ligue, conf).ids;
  return classementCoachs(ligue, conf, tit)
    .slice(0, 20)
    .map((c) => c.id);
}

function selectionner(ligue: Ligue, conf: Conference): SelectionConference {
  const pct = Object.fromEntries(classementLigue(ligue.equipes, Object.values(ligue.resultats)).map((l) => [l.equipeId, l]));
  const prep = prepCourante(ligue);
  const t = prep?.titulaires?.[conf] ?? titulairesFans(ligue, conf);
  const titulaires = t.ids.filter((id) => ligue.joueurs[id]);
  const fans = t.votesFans;
  const dispo = (id: string) => !absentAllStar(ligue.joueurs[id]);
  const coachs = classementCoachs(ligue, conf, titulaires);
  const remplacants = (prep?.remplacants?.[conf] ?? remplacantsCoachs(ligue, conf, titulaires)).filter((id) => ligue.joueurs[id]);
  // Blessés : le commissaire désigne un remplaçant.
  const remplacesBlesses: string[] = [];
  for (const liste of [titulaires, remplacants])
    for (let i = 0; i < liste.length; i++)
      if (!dispo(liste[i])) {
        const sub = coachs.find((c) => dispo(c.id) && !titulaires.includes(c.id) && !remplacants.includes(c.id) && !remplacesBlesses.includes(c.id));
        if (sub) remplacesBlesses.push(sub.id);
      }
  const meilleure = ligue.equipes.filter((e) => e.conference === conf).sort((a, b) => (pct[b.id]?.pct ?? 0) - (pct[a.id]?.pct ?? 0))[0];
  return {
    titulaires,
    remplacants,
    remplacesBlesses,
    coach: { equipeId: meilleure.id, nom: nomDirigeant(ligue, meilleure.id, 'coach') },
    votesFans: fans.slice(0, 10),
    detailVote: t.detailVote,
  };
}

const nomEq = (ligue: Ligue, id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;

/** Annonce des titulaires (vote des fans), environ 2 semaines et demie avant le week-end. */
export function annoncerTitulaires(ligue: Ligue): void {
  const prep: PrepAllStar = (ligue.allStarPrep = prepCourante(ligue) ?? { saison: ligue.saison });
  if (prep.titulaires) return;
  prep.titulaires = { Est: titulairesFans(ligue, 'Est'), Ouest: titulairesFans(ligue, 'Ouest') };
  const texte = (['Est', 'Ouest'] as Conference[])
    .map((c) => `${c} : ${prep.titulaires![c].ids.map((id) => `${ligue.joueurs[id].nom} (${nomEq(ligue, ligue.joueurs[id].equipeId)})`).join(', ')}.`)
    .join(' ');
  const premier = (['Est', 'Ouest'] as Conference[]).map((c) => prep.titulaires![c].votesFans[0]).sort((a, b) => b.voix - a.voix)[0];
  publier(ligue, {
    type: 'evenement',
    titre: `All-Star Game : les titulaires désignés`,
    texte: `Vote des fans (50 %), des joueurs (25 %) et des médias (25 %) : ${texte}${premier ? ` ${ligue.joueurs[premier.id].nom} termine en tête du vote des fans avec ${(Math.round(premier.voix / 1000) * 1000).toLocaleString('fr-FR')} voix.` : ''} Les remplaçants seront choisis par les coachs.`,
    equipes: [...new Set((['Est', 'Ouest'] as Conference[]).flatMap((c) => prep.titulaires![c].ids.map((id) => ligue.joueurs[id].equipeId)))],
    joueurs: (['Est', 'Ouest'] as Conference[]).flatMap((c) => prep.titulaires![c].ids),
    importance: 3,
  });
  for (const c of ['Est', 'Ouest'] as Conference[])
    for (const id of prep.titulaires[c].ids)
      if (ligue.joueurs[id].equipeId === ligue.equipeJoueur)
        notifier(ligue, {
          cat: 'recompense',
          titre: `${ligue.joueurs[id].nom} titulaire au All-Star Game !`,
          texte: `Fans, joueurs et médias ont placé ${ligue.joueurs[id].nom} dans le cinq de départ de l’${c} pour le All-Star Game à ${ligue.equipes.find((e) => e.id === villeAllStar(ligue, ligue.saison))?.ville}.`,
          joueurId: id,
          page: 'allstar',
        });
  notifier(ligue, {
    cat: 'direction',
    titre: 'Vote des coachs : choisis tes remplaçants All-Star',
    texte: `Comme les 29 autres coachs, tu votes pour les ${NB_VOTE_COACH} remplaçants de chaque conférence. Ton vote compte : ouvre la page All-Star avant l’annonce des remplaçants.`,
    page: 'allstar',
  });
}

/** Annonce des remplaçants (vote des coachs, dont le tien), une dizaine de jours avant le week-end. */
export function annoncerRemplacants(ligue: Ligue): void {
  annoncerTitulaires(ligue);
  const prep = prepCourante(ligue)!;
  if (prep.remplacants) return;
  prep.remplacants = {
    Est: remplacantsCoachs(ligue, 'Est', prep.titulaires!.Est.ids),
    Ouest: remplacantsCoachs(ligue, 'Ouest', prep.titulaires!.Ouest.ids),
  };
  publier(ligue, {
    type: 'evenement',
    titre: 'All-Star Game : les remplaçants désignés par les coachs',
    texte: (['Est', 'Ouest'] as Conference[]).map((c) => `${c} : ${prep.remplacants![c].map((id) => ligue.joueurs[id].nom).join(', ')}.`).join(' '),
    equipes: [...new Set((['Est', 'Ouest'] as Conference[]).flatMap((c) => prep.remplacants![c].map((id) => ligue.joueurs[id].equipeId)))],
    joueurs: (['Est', 'Ouest'] as Conference[]).flatMap((c) => prep.remplacants![c]),
    importance: 2,
  });
  for (const c of ['Est', 'Ouest'] as Conference[])
    for (const id of prep.remplacants[c])
      if (ligue.joueurs[id].equipeId === ligue.equipeJoueur)
        notifier(ligue, {
          cat: 'recompense',
          titre: `${ligue.joueurs[id].nom} sélectionné au All-Star Game`,
          texte: `Les coachs ont choisi ${ligue.joueurs[id].nom} parmi les remplaçants de l’${c}.`,
          joueurId: id,
          page: 'allstar',
        });
}

/** Les annonces du calendrier All-Star (appelé chaque jour de saison régulière). */
export function journeeAllStar(ligue: Ligue): void {
  if (ligue.phase !== 'saison') return;
  const j = jourAllStar(ligue);
  if (ligue.jour === j - 17) annoncerTitulaires(ligue);
  if (ligue.jour === j - 10) annoncerRemplacants(ligue);
}

/** Match d'exhibition : on joue pour le spectacle, peu de défense, beaucoup de points. */
function exhibition(rng: Aleatoire, ligue: Ligue, a: string[], b: string[], nomA: string, nomB: string, rythme: number): MatchExhibition {
  const m = (ids: string[]) => ids.map((id) => ligue.joueurs[id]).filter(Boolean);
  const box = (js: Joueur[]): LigneAllStar[] =>
    js.map((j, i) => {
      const min = Math.max(8, Math.round((i < 5 ? 25 : 17) + rng.normale(0, 3)));
      const att = [j.attributs.tir3, j.attributs.finition, j.attributs.miDistance];
      const talent = (Math.max(...att) + att.reduce((x, y) => x + y, 0) / 3) / 2;
      const tpm = Math.max(0, Math.round(((j.attributs.tir3 - 50) / 12) * (min / 24) * rythme + rng.normale(0, 1.3)));
      const pts = Math.max(2, Math.round(((talent - 45) / 2.1) * (min / 24) * rythme + tpm + rng.normale(0, 4)));
      return {
        id: j.id,
        equipeId: j.equipeId,
        min,
        pts,
        reb: Math.max(0, Math.round(((j.attributs.rebond - 40) / 7) * (min / 24) + rng.normale(0, 1.5))),
        ast: Math.max(0, Math.round(((j.attributs.passe - 40) / 7) * (min / 24) + rng.normale(0, 1.5))),
        tpm,
      };
    });
  const boxA = box(m(a));
  const boxB = box(m(b));
  let scoreA = boxA.reduce((s, l) => s + l.pts, 0);
  let scoreB = boxB.reduce((s, l) => s + l.pts, 0);
  if (scoreA === scoreB) {
    boxA[0].pts += 2;
    scoreA += 2;
  }
  const gagnants = scoreA > scoreB ? boxA : boxB;
  const mvp = [...gagnants].sort((x, y) => y.pts + y.reb * 0.7 + y.ast * 0.7 - (x.pts + x.reb * 0.7 + x.ast * 0.7))[0].id;
  return { nomA, nomB, scoreA, scoreB, boxA, boxB, mvp };
}

/** Note d'un tireur : adresse à 3 pts, avec un bonus pour le volume (un 45 % sur 9 tirs vaut mieux qu'un 47 % sur 5). */
export function scoreTireur(m: Moyennes): number {
  return m.tpPct * 100 + Math.min(m.tpa, 11) * 0.9;
}

/** Concours à 3 points : 8 tireurs, 27 tirs (dont les ballons « money » à 2 points), finale à 3. */
function concoursTirs(rng: Aleatoire, ligue: Ligue, tous: { j: Joueur; m: Moyennes }[]): ConcoursTirs {
  // Les meilleurs tireurs de la saison : le pourcentage d'abord, pondéré par le volume (au moins 5 tirs à 3 pts par match).
  const tireurs = tous
    .filter((x) => x.m.tpa >= 5 && x.m.mj >= 20)
    .sort((a, b) => scoreTireur(b.m) - scoreTireur(a.m))
    .slice(0, 8)
    .map((x) => x.j);
  const pctSaison = Object.fromEntries(tous.map((x) => [x.j.id, x.m.tpPct]));
  const serie = (j: Joueur) => {
    let score = 0;
    const adresse = 0.42 + ((pctSaison[j.id] ?? 0.37) - 0.37) * 1.3 + (j.attributs.tir3 - 75) * 0.004;
    for (let rack = 0; rack < 5; rack++)
      for (let b = 0; b < 5; b++) {
        const p = Math.max(0.2, Math.min(0.8, adresse - rack * 0.01));
        if (rng.chance(p)) score += b === 4 || rack === 4 ? 2 : 1; // dernier ballon de chaque rack + rack « money »
      }
    for (let k = 0; k < 2; k++) if (rng.chance(0.45 + (j.attributs.tir3 - 75) * 0.01)) score += 3; // ballons « Starry » à 3 points
    return score;
  };
  const t1 = tireurs.map((j) => ({ id: j.id, score: serie(j) })).sort((a, b) => b.score - a.score);
  const t2 = t1
    .slice(0, 3)
    .map((x) => ({ id: x.id, score: serie(ligue.joueurs[x.id]) }))
    .sort((a, b) => b.score - a.score);
  return { tours: [t1, t2], vainqueur: t2[0]?.id ?? '' };
}

const DUNKS = [
  'un moulin à 360°',
  'un passage entre les jambes',
  'un dunk depuis la ligne des lancers francs',
  'un dunk par-dessus une mascotte',
  'un « tomahawk » en reverse',
  'un alley-oop rebondi sur le panneau',
  'un 540° les yeux bandés',
  'un dunk par-dessus un coéquipier assis',
  'un « double clutch » main gauche',
  'un dunk du coude',
];

/** Concours de dunk : 4 athlètes, 5 juges notent de 6 à 10, deux dunks par tour, finale à deux. */
function concoursDunk(rng: Aleatoire, ligue: Ligue, tous: { j: Joueur; m: Moyennes }[]): ConcoursDunk {
  const athletes = tous
    .filter((x) => x.j.age <= 27 && x.j.poste !== 'C' && x.j.general < 86)
    .sort((a, b) => b.j.attributs.detente + b.j.attributs.vitesse * 0.3 - (a.j.attributs.detente + a.j.attributs.vitesse * 0.3))
    .slice(0, 4)
    .map((x) => x.j);
  const passage = (j: Joueur) => {
    const notes: number[] = [];
    const dunks: string[] = [];
    for (let d = 0; d < 2; d++) {
      const qualite = (j.attributs.detente - 70) / 6 + rng.normale(0, 1.2);
      const n = Math.max(30, Math.min(50, Math.round(42 + qualite * 1.6)));
      notes.push(n);
      dunks.push(DUNKS[rng.entier(0, DUNKS.length - 1)]);
    }
    return { id: j.id, notes, dunks };
  };
  const total = (x: { notes: number[] }) => x.notes.reduce((a, b) => a + b, 0);
  const t1 = athletes.map(passage).sort((a, b) => total(b) - total(a));
  const t2 = t1
    .slice(0, 2)
    .map((x) => passage(ligue.joueurs[x.id]))
    .sort((a, b) => total(b) - total(a));
  return { tours: [t1, t2], vainqueur: t2[0]?.id ?? '' };
}

/** Le All-Star Weekend de la saison (appelé le jour venu). */
export function jouerAllStar(ligue: Ligue): AllStar {
  const rng = new Aleatoire((hacher('allstar' + ligue.saison) ^ ligue.graine) >>> 0);
  const selections = { Est: selectionner(ligue, 'Est'), Ouest: selectionner(ligue, 'Ouest') } as Record<Conference, SelectionConference>;
  const effectifAS = (c: Conference) => {
    const s = selections[c];
    return [...s.titulaires, ...s.remplacants, ...s.remplacesBlesses].filter((id) => !absentAllStar(ligue.joueurs[id]));
  };
  const tous = lignes(ligue);
  // Match des rookies : rookies contre joueurs de 2e année. Un jeune déjà All-Star joue le vrai match, pas celui-ci.
  const allStars = new Set((['Est', 'Ouest'] as Conference[]).flatMap((c) => effectifAS(c)));
  const jeunes = (exp: (j: Joueur) => boolean) =>
    tous
      .filter((x) => exp(x.j) && !allStars.has(x.j.id))
      .sort((a, b) => production(b.m) - production(a.m))
      .slice(0, 10)
      .map((x) => x.j.id);
  const rookies = exhibition(
    rng,
    ligue,
    jeunes((j) => !!j.rookie),
    jeunes((j) => !j.rookie && (j.experience ?? 9) <= 1),
    'Rookies',
    'Sophomores',
    1.2,
  );
  const as: AllStar = {
    saison: ligue.saison,
    hote: villeAllStar(ligue, ligue.saison),
    jour: ligue.jour,
    selections,
    rookies,
    troisPoints: concoursTirs(rng, ligue, tous),
    dunk: concoursDunk(rng, ligue, tous),
    match: exhibition(rng, ligue, effectifAS('Est'), effectifAS('Ouest'), 'Est', 'Ouest', 1.24),
  };
  // Une sélection fait plaisir.
  for (const c of ['Est', 'Ouest'] as Conference[]) for (const id of effectifAS(c)) ligue.joueurs[id].moral = Math.min(95, ligue.joueurs[id].moral + 5);
  ligue.allStar = [...(ligue.allStar ?? []).filter((a) => a.saison !== ligue.saison), as];
  return as;
}
