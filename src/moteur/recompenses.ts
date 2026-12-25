// Récompenses en cours de saison (joueur de la semaine, joueur du mois, rookie du mois)
// et MVP ladder mensuel publié par un média. Tout se base sur les stats et le bilan de l'équipe,
// jamais sur la note générale.

import mediasJson from '../data/medias.json';
import { Aleatoire } from './rng';
import { publier } from './actualites';
import { classementLigue } from './classement';
import { production, scoreMvp } from './mvp';
import { notifier } from './notifications';
import type { Ligue } from './saison';
import type { Conference, ResultatMatch } from './types';

export interface Media {
  id: string;
  media: string;
  journaliste: string;
  role: string;
  preferences: { stats: number; victoires: number; defense: number; efficacite: number };
}

export const MEDIAS = mediasJson as Media[];

export type TypeRecompense = 'semaine' | 'mois' | 'rookieMois';

export interface LigneRecompense {
  mj: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  fgPct: number;
  v: number;
  d: number;
}

export interface Recompense {
  saison: number;
  type: TypeRecompense;
  conference: Conference;
  /** jour de publication */
  jour: number;
  debut: number;
  fin: number;
  joueurId: string;
  equipeId: string;
  ligne: LigneRecompense;
}

export interface EntreeLadder {
  rang: number;
  joueurId: string;
  equipeId: string;
  v: number;
  d: number;
  mj: number;
  pts: number;
  reb: number;
  ast: number;
  tsPct: number;
  /** places gagnées (+) ou perdues (−) depuis le ladder précédent ; null = nouveau */
  evolution: number | null;
  commentaire: string;
}

export interface Ladder {
  saison: number;
  numero: number;
  jour: number;
  final: boolean;
  mediaId: string;
  titre: string;
  intro: string;
  entrees: EntreeLadder[];
  /** 2 : critères proches du vote de MVP (absent : ancienne formule) */
  formule?: number;
}

// ---------- Outils ----------

function date(ligue: Ligue, jour: number): Date {
  const d = new Date(ligue.dateDebut + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + jour);
  return d;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

interface Cumul {
  joueurId: string;
  equipeId: string;
  mj: number;
  sec: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgm: number;
  fga: number;
  fta: number;
  gmsc: number;
}

/** Stats cumulées des matchs de saison régulière joués entre deux jours (inclus). */
function statsPeriode(ligue: Ligue, debut: number, fin: number) {
  const joueurs: Record<string, Cumul> = {};
  const equipes: Record<string, { v: number; d: number }> = {};
  const res: ResultatMatch[] = Object.values(ligue.resultats).filter((r) => r.phase === 'saison' && r.jour >= debut && r.jour <= fin);
  for (const r of res) {
    const gagnant = r.scoreDom > r.scoreExt ? r.domicile : r.exterieur;
    for (const id of [r.domicile, r.exterieur]) {
      const e = (equipes[id] ??= { v: 0, d: 0 });
      if (id === gagnant) e.v++;
      else e.d++;
    }
    for (const l of r.box) {
      if (l.sec <= 0) continue;
      const c = (joueurs[l.joueurId] ??= {
        joueurId: l.joueurId,
        equipeId: l.equipeId,
        mj: 0,
        sec: 0,
        pts: 0,
        reb: 0,
        ast: 0,
        stl: 0,
        blk: 0,
        tov: 0,
        fgm: 0,
        fga: 0,
        fta: 0,
        gmsc: 0,
      });
      c.equipeId = l.equipeId;
      c.mj++;
      c.sec += l.sec;
      c.pts += l.pts;
      c.reb += l.oreb + l.dreb;
      c.ast += l.ast;
      c.stl += l.stl;
      c.blk += l.blk;
      c.tov += l.tov;
      c.fgm += l.fgm;
      c.fga += l.fga;
      c.fta += l.fta;
      // Game score de John Hollinger
      c.gmsc +=
        l.pts + 0.4 * l.fgm - 0.7 * l.fga - 0.4 * (l.fta - l.ftm) + 0.7 * l.oreb + 0.3 * l.dreb + l.stl + 0.7 * l.ast + 0.7 * l.blk - 0.4 * l.pf - l.tov;
    }
  }
  return { joueurs, equipes, nbMatchs: res.length };
}

function conferenceDe(ligue: Ligue, equipeId: string): Conference {
  return ligue.equipes.find((e) => e.id === equipeId)!.conference;
}

function ligne(c: Cumul, eq: { v: number; d: number }): LigneRecompense {
  const n = Math.max(1, c.mj);
  return {
    mj: c.mj,
    pts: c.pts / n,
    reb: c.reb / n,
    ast: c.ast / n,
    stl: c.stl / n,
    blk: c.blk / n,
    fgPct: c.fga ? c.fgm / c.fga : 0,
    v: eq.v,
    d: eq.d,
  };
}

/** Désigne un lauréat par conférence pour une période. */
function designer(ligue: Ligue, type: TypeRecompense, debut: number, fin: number, jour: number, minMatchs: number): Recompense[] {
  const { joueurs, equipes } = statsPeriode(ligue, debut, fin);
  const sortie: Recompense[] = [];
  for (const conf of ['Est', 'Ouest'] as Conference[]) {
    const candidats = Object.values(joueurs).filter((c) => {
      if (c.mj < minMatchs || conferenceDe(ligue, c.equipeId) !== conf) return false;
      if (type === 'rookieMois') return !!ligue.joueurs[c.joueurId]?.rookie;
      return true;
    });
    if (!candidats.length) continue;
    const score = (c: Cumul) => {
      const eq = equipes[c.equipeId] ?? { v: 0, d: 0 };
      const pct = eq.v + eq.d ? eq.v / (eq.v + eq.d) : 0.5;
      const moyenne = c.gmsc / c.mj;
      // Le rookie du mois juge la performance individuelle seule (comme le Rookie de l'année).
      return type === 'rookieMois' ? moyenne * Math.sqrt(c.mj) : moyenne * Math.sqrt(c.mj) * (0.7 + 0.6 * pct);
    };
    const meilleur = candidats.sort((a, b) => score(b) - score(a))[0];
    sortie.push({
      saison: ligue.saison,
      type,
      conference: conf,
      jour,
      debut,
      fin,
      joueurId: meilleur.joueurId,
      equipeId: meilleur.equipeId,
      ligne: ligne(meilleur, equipes[meilleur.equipeId] ?? { v: 0, d: 0 }),
    });
  }
  return sortie;
}

// ---------- MVP ladder ----------

function choisir<T>(rng: Aleatoire, liste: T[]): T {
  return liste[Math.floor(rng.suivant() * liste.length)];
}

const f1 = (x: number) => x.toFixed(1).replace('.', ',');

function commentaire(rng: Aleatoire, ligue: Ligue, e: EntreeLadder): string {
  const nom = ligue.joueurs[e.joueurId]?.nom ?? e.joueurId;
  const equipe = ligue.equipes.find((x) => x.id === e.equipeId)!;
  const ligneStats = `${f1(e.pts)} pts, ${f1(e.reb)} rbd et ${f1(e.ast)} pd`;
  const bilan = `${e.v}-${e.d}`;
  const pct = e.v / Math.max(1, e.v + e.d);
  if (e.rang === 1) {
    if (e.evolution === 0)
      return choisir(rng, [
        `Toujours le patron de la course. ${nom} tourne à ${ligneStats}, et les ${equipe.nom} (${bilan}) suivent.`,
        `Rien à redire : ${ligneStats} de moyenne pour ${nom}, qui garde la tête de ce classement.`,
        `${nom} reste numéro 1. Difficile de faire mieux que ${ligneStats} avec une équipe à ${bilan}.`,
      ]);
    return choisir(rng, [
      `Nouveau numéro 1 ! ${nom} prend la tête grâce à ${ligneStats} et un bilan de ${bilan} pour les ${equipe.nom}.`,
      `${nom} s'empare de la première place : ${ligneStats}, et des ${equipe.nom} qui gagnent (${bilan}).`,
    ]);
  }
  if (e.evolution === null)
    return choisir(rng, [
      `Entrée dans le top 10 pour ${nom} : ${ligneStats}, impossible de l'ignorer plus longtemps.`,
      `Première apparition de ${nom} dans ce classement. ${ligneStats}, avec des ${equipe.nom} à ${bilan}.`,
    ]);
  if (e.evolution >= 2)
    return choisir(rng, [
      `Belle remontée (+${e.evolution}) pour ${nom}, porté par ${ligneStats}.`,
      `${nom} grimpe de ${e.evolution} places : les ${equipe.nom} sont à ${bilan} et il y est pour beaucoup.`,
    ]);
  if (e.evolution <= -2)
    return choisir(rng, [
      `${nom} recule de ${-e.evolution} places${pct < 0.5 ? `, plombé par le bilan des ${equipe.nom} (${bilan})` : ''}. Ses ${ligneStats} restent solides.`,
      `Petit coup de moins bien pour ${nom} (−${-e.evolution}), mais ${ligneStats}, ça reste du très haut niveau.`,
    ]);
  if (pct >= 0.65)
    return choisir(rng, [
      `${ligneStats} pour le leader des ${equipe.nom}, une des meilleures équipes de la ligue (${bilan}).`,
      `Gagner aide toujours : ${nom} et les ${equipe.nom} (${bilan}) font partie des références.`,
    ]);
  if (pct < 0.45)
    return choisir(rng, [
      `Les chiffres sont là (${ligneStats}), mais le bilan des ${equipe.nom} (${bilan}) l'empêche de viser plus haut.`,
      `${nom} fait tout ce qu'il peut (${ligneStats}). Il faudra que les ${equipe.nom} gagnent davantage.`,
    ]);
  return choisir(rng, [
    `${nom} reste dans la course avec ${ligneStats}.`,
    `Régulier : ${ligneStats} pour ${nom}, avec des ${equipe.nom} à ${bilan}.`,
    `${ligneStats}. ${nom} est toujours là, à l'affût.`,
  ]);
}

/** Le classement d'un journaliste au matin d'un jour donné : les critères du vote de MVP, vus par lui seul. */
function construireLadder(ligue: Ligue, numero: number, jour: number, final: boolean, avant: Ladder | undefined): Ladder | null {
  const resultats = Object.values(ligue.resultats).filter((r) => r.phase === 'saison' && r.jour < jour);
  const classement = classementLigue(ligue.equipes, resultats);
  const bilan = Object.fromEntries(classement.map((l) => [l.equipeId, l]));
  if (Math.max(0, ...classement.map((l) => l.v + l.d)) < 8) return null;
  const rangConf: Record<string, number> = {};
  const parConf: Record<string, number> = {};
  for (const l of classement) {
    const conf = conferenceDe(ligue, l.equipeId);
    rangConf[l.equipeId] = parConf[conf] = (parConf[conf] ?? 0) + 1;
  }
  const media = MEDIAS[(ligue.saison * 7 + numero * 3) % MEDIAS.length];
  const rng = new Aleatoire((ligue.saison * 1000 + numero * 37 + jour) >>> 0);
  const p = media.preferences;
  const candidats = Object.values(statsPeriode(ligue, 0, jour - 1).joueurs)
    .filter((s) => bilan[s.equipeId])
    .map((s) => {
      const l = bilan[s.equipeId];
      const n = Math.max(1, s.mj);
      const ts = s.fga + s.fta ? s.pts / (2 * (s.fga + 0.44 * s.fta)) : 0;
      const m = { pts: s.pts / n, reb: s.reb / n, ast: s.ast / n, stl: s.stl / n, blk: s.blk / n, tov: s.tov / n, tsPct: ts, min: s.sec / n / 60 };
      // C'est l'avis d'une seule personne : ses goûts et son impression du mois pèsent, le vote final (100 journalistes)
      // peut donc donner autre chose. Mais il part des mêmes critères, pour ne pas s'en éloigner trop.
      const total = Math.max(1, production(m));
      const gouts =
        1 +
        (p.stats - 1) * ((1.2 * m.pts) / total) +
        (p.defense - 1) * 2 * ((2 * m.stl + 1.6 * m.blk) / total) +
        (p.efficacite - 1) * (ts - 0.575) * 4 +
        (p.victoires - 1) * 1.5 * (l.pct - 0.5);
      const impression = 1 + Math.max(-0.14, Math.min(0.14, rng.normale(0, 0.07)));
      const score = scoreMvp(m, l.pct, rangConf[s.equipeId]) * gouts * impression;
      return { s, eq: { v: l.v, d: l.d }, pts: m.pts, reb: m.reb, ast: m.ast, ts, score, eligible: s.mj >= Math.max(1, 0.7 * (l.v + l.d)) };
    })
    .filter((c) => c.eligible)
    .sort((x, y) => y.score - x.score)
    .slice(0, 10);
  const entrees: EntreeLadder[] = candidats.map((c, i) => {
    const ancien = avant?.entrees.find((e) => e.joueurId === c.s.joueurId);
    const e: EntreeLadder = {
      rang: i + 1,
      joueurId: c.s.joueurId,
      equipeId: c.s.equipeId,
      v: c.eq.v,
      d: c.eq.d,
      mj: c.s.mj,
      pts: c.pts,
      reb: c.reb,
      ast: c.ast,
      tsPct: c.ts,
      evolution: avant ? (ancien ? ancien.rang - (i + 1) : null) : 0,
      commentaire: '',
    };
    e.commentaire = commentaire(rng, ligue, e);
    return e;
  });
  if (!entrees.length) return null;
  const leader = ligue.joueurs[entrees[0].joueurId]?.nom ?? '';
  const second = ligue.joueurs[entrees[1]?.joueurId]?.nom ?? '';
  const moisPublication = MOIS[date(ligue, jour).getUTCMonth()];
  const titre = final
    ? `MVP ladder final : le classement de ${media.journaliste} avant le vote`
    : `MVP ladder n°${numero} (${moisPublication}) : ${leader} ${avant && avant.entrees[0]?.joueurId === entrees[0].joueurId ? 'garde la tête' : 'en tête'}`;
  const intro = final
    ? choisir(rng, [
        `La saison régulière est terminée. Voici mon dernier classement : ce n'est pas le vote officiel, mais pour moi, ${leader} mérite le trophée, juste devant ${second}.`,
        `Fin de la saison régulière. Mon bulletin est prêt : ${leader} en tête, ${second} en embuscade. Place au vote des journalistes.`,
      ])
    : numero === 1
      ? choisir(rng, [
          `Premier ladder de la saison ! Les tendances commencent à se dessiner : ${leader} ouvre le bal devant ${second}.`,
          `Assez de matchs ont été joués pour un premier classement. ${leader} démarre en trombe, ${second} n'est pas loin.`,
        ])
      : choisir(rng, [
          `Un mois de plus et la course s'affine. ${leader} est devant, mais ${second} pousse fort.`,
          `Le débat est lancé : ${leader} ou ${second} ? Voici ma hiérarchie du moment.`,
          `Le classement bouge encore. ${leader} occupe la première place ce mois-ci.`,
        ]);
  return { saison: ligue.saison, numero, jour, final, mediaId: media.id, titre, intro, entrees, formule: 2 };
}

/** Le message qui annonce un ladder. */
function messageLadder(ligue: Ligue, l: Ladder) {
  const media = mediaParId(l.mediaId);
  const nom = (i: number) => ligue.joueurs[l.entrees[i]?.joueurId]?.nom ?? '';
  const mien = l.entrees.find((e) => e.equipeId === ligue.equipeJoueur);
  return {
    titre: l.final ? `MVP ladder final : ${nom(0)} en tête` : `MVP ladder de ${MOIS[date(ligue, l.jour).getUTCMonth()]} : ${nom(0)} en tête`,
    texte: `${media.journaliste} (${media.media}) publie son classement : 1. ${nom(0)}${nom(1) ? `, 2. ${nom(1)}` : ''}.${
      mien ? ` Ton joueur ${ligue.joueurs[mien.joueurId]?.nom} est ${mien.rang === 1 ? '1er' : `${mien.rang}e`}.` : ' Aucun de tes joueurs dans le top 10.'
    }`,
  };
}

export function publierLadder(ligue: Ligue, final: boolean): Ladder | null {
  const precedents = ligue.ladders.filter((l) => l.saison === ligue.saison);
  const ladder = construireLadder(ligue, precedents.length + 1, ligue.jour, final, precedents[precedents.length - 1]);
  if (!ladder) return null;
  ligue.ladders.push(ladder);
  // Chaque publication arrive dans tes messages (un clic ouvre le classement).
  notifier(ligue, { cat: 'recompense', ...messageLadder(ligue, ladder), page: 'recompenses' });
  return ladder;
}

/** Parties d'avant la nouvelle formule : les ladders de la saison en cours sont recalculés à leur date, avec leurs messages. */
export function corrigerLadders(ligue: Ligue): void {
  const saison = ligue.ladders.filter((l) => l.saison === ligue.saison);
  if (saison.every((l) => l.formule === 2)) return;
  let avant: Ladder | undefined;
  for (const l of saison) {
    const ancien = messageLadder(ligue, l);
    const neuf = construireLadder(ligue, l.numero, l.jour, l.final, avant);
    if (neuf) {
      const message = ligue.notifications?.find((m) => m.titre === ancien.titre && m.texte === ancien.texte);
      Object.assign(l, neuf);
      if (message) Object.assign(message, messageLadder(ligue, l));
    }
    avant = l;
  }
}

// ---------- Publications automatiques ----------

/**
 * Appelée au début de chaque nouveau jour : publie les récompenses dues.
 * - Lundi : joueurs de la semaine (lundi-dimanche précédents), un par conférence.
 * - 1er du mois : joueurs et rookies du mois précédent, et MVP ladder.
 * - Fin de saison régulière : récompenses du dernier mois (partiel) et ladder final.
 */
export function publierRecompenses(ligue: Ligue, finSaisonReguliere: boolean): void {
  const jour = ligue.jour;
  const d = date(ligue, jour);
  const veille = jour - 1;
  const dejaPublie = (type: TypeRecompense) => ligue.recompenses.some((r) => r.saison === ligue.saison && r.type === type && r.jour === jour);

  const aJoue = (debut: number, fin: number) => Object.values(ligue.resultats).some((r) => r.phase === 'saison' && r.jour >= debut && r.jour <= fin);

  // Semaine : du lundi au dimanche précédents.
  if (d.getUTCDay() === 1 && !dejaPublie('semaine')) {
    const debut = Math.max(0, jour - 7);
    if (aJoue(debut, veille)) annoncer(ligue, designer(ligue, 'semaine', debut, veille, jour, 2));
  }
  const debutMois = (j: number) => j - (date(ligue, j).getUTCDate() - 1);
  // Mois : le 1er du mois, ou à la fin de la saison régulière pour le dernier mois entamé.
  if ((d.getUTCDate() === 1 || finSaisonReguliere) && !dejaPublie('mois')) {
    const fin = veille;
    const debut = Math.max(0, debutMois(fin));
    if (aJoue(debut, fin)) {
      // Le mois d'ouverture (une dizaine de jours en octobre) est fusionné avec le suivant, comme en NBA.
      const moisOuverture = date(ligue, 0).getUTCMonth();
      const finEnOuverture = date(ligue, fin).getUTCMonth() === moisOuverture && !finSaisonReguliere;
      const debutEffectif = debut > 0 && date(ligue, debut - 1).getUTCMonth() === moisOuverture ? 0 : debut;
      if (!finEnOuverture) {
        const nbMatchs = statsPeriode(ligue, debutEffectif, fin).nbMatchs;
        const min = nbMatchs > 60 ? 6 : 3;
        annoncer(ligue, designer(ligue, 'mois', debutEffectif, fin, jour, min));
        annoncer(ligue, designer(ligue, 'rookieMois', debutEffectif, fin, jour, min));
      }
    }
    if (!finSaisonReguliere) publierLadder(ligue, false);
  }
  if (finSaisonReguliere && !ligue.ladders.some((l) => l.saison === ligue.saison && l.final)) publierLadder(ligue, true);
}

/**
 * Enregistre les récompenses et les annonce : une news (le mois fait la une) et, si c'est un de tes joueurs,
 * une notification dans ta boîte de réception.
 */
function annoncer(ligue: Ligue, liste: Recompense[]): void {
  if (!liste.length) return;
  ligue.recompenses.push(...liste);
  const type = liste[0].type;
  const libelle = libelleRecompense(type);
  const nom = (r: Recompense) => ligue.joueurs[r.joueurId]?.nom ?? r.joueurId;
  const nomEquipe = (id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;
  const f = (x: number) => x.toFixed(1).replace('.', ',');
  const detail = (r: Recompense) =>
    `${nom(r)} (${nomEquipe(r.equipeId)}, ${r.conference}) : ${f(r.ligne.pts)} pts, ${f(r.ligne.reb)} rbd, ${f(r.ligne.ast)} pd en ${r.ligne.mj} match${r.ligne.mj > 1 ? 's' : ''}, bilan ${r.ligne.v}-${r.ligne.d}.`;
  const moi = ligue.equipeJoueur;
  const mien = liste.some((r) => r.equipeId === moi);
  const periode = type === 'semaine' ? 'de la semaine' : 'du mois';
  const pluriel = type === 'rookieMois' ? `Rookies ${periode}` : `Joueurs ${periode}`;
  publier(
    ligue,
    {
      type: 'evenement',
      titre: `${pluriel} : ${liste.map(nom).join(' et ')}`,
      texte: liste.map(detail).join(' '),
      equipes: [...new Set(liste.map((r) => r.equipeId))],
      joueurs: liste.map((r) => r.joueurId),
      importance: type === 'mois' || mien ? 3 : 2,
    },
    { notifier: false },
  );
  for (const r of liste)
    if (r.equipeId === moi)
      notifier(ligue, {
        cat: 'recompense',
        titre: `${nom(r)} élu ${libelle.toLowerCase()} (${r.conference}) !`,
        texte: detail(r),
        joueurId: r.joueurId,
        page: 'recompenses',
        onglet: r.type,
      });
}

export function libelleRecompense(type: TypeRecompense): string {
  return { semaine: 'Joueur de la semaine', mois: 'Joueur du mois', rookieMois: 'Rookie du mois' }[type];
}

export function mediaParId(id: string): Media {
  return MEDIAS.find((m) => m.id === id) ?? MEDIAS[0];
}
