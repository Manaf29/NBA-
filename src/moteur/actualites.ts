import { LIGUE } from './marque';
// Fil d'actualités de la ligue : résultats, grosses performances, blessures, transactions,
// séries, rumeurs, et articles des magazines (portraits, reportages, classements).
// Tout est généré à partir de ce qui s'est vraiment passé dans la partie.

import { Aleatoire, hacher } from './rng';
import { MEDIAS } from './recompenses';
import { villeAllStar } from './allstar';
import { COMMISSAIRE } from './commissaire';
import { moyennes } from './stats';
import { saisonsRatees } from './vestiaire';
import type { Ligue } from './saison';
import { notifier, type CatNotif } from './notifications';
import type { LigneStats, ResultatMatch } from './types';
import type { Transaction } from './intersaison';
import { INFOS_AWARD, type ResultatAward } from './awards';
import { corpsAward, corpsChampion, corpsSerie, titreAward } from './redaction';

export type TypeActu = 'match' | 'performance' | 'blessure' | 'transaction' | 'serie' | 'rumeur' | 'article' | 'presse' | 'evenement';

export const LIBELLE_ACTU: Record<TypeActu, string> = {
  match: 'Match',
  performance: 'Performance',
  blessure: 'Blessure',
  transaction: 'Transaction',
  serie: 'Série',
  rumeur: 'Rumeur',
  article: 'Magazine',
  presse: 'Presse',
  evenement: 'Événement',
};

export const ICONE_ACTU: Record<TypeActu, string> = {
  match: '🏀',
  performance: '🔥',
  blessure: '🚑',
  transaction: '🔁',
  serie: '📈',
  rumeur: '👂',
  article: '📰',
  presse: '🎤',
  evenement: '🏆',
};

export interface Actu {
  id: string;
  saison: number;
  jour: number;
  type: TypeActu;
  titre: string;
  texte: string;
  equipes: string[];
  joueurs: string[];
  /** 1 : brève, 2 : article, 3 : gros titre */
  importance: 1 | 2 | 3;
  /** média qui publie (articles, rumeurs) */
  media?: string;
  /** auteur de l'article */
  auteur?: string;
  /** article complet (paragraphes), rédigé au moment de la publication pour les articles et gros titres */
  corps?: string[];
}

/** Nombre d'actualités gardées dans la sauvegarde. */
export const MAX_ACTUS = 600;

/**
 * Saison du calendrier en cours. Pendant l'intersaison, la saison est déjà passée à la suivante mais les jours
 * comptent encore depuis le début de la saison qui se termine : une news de mai est rangée dans cette saison-là,
 * sinon elle passerait devant toute la saison suivante (jour 217 > jour 30).
 */
export function saisonCalendrier(ligue: Pick<Ligue, 'saison' | 'dateDebut'>): number {
  const annee = Number(ligue.dateDebut?.slice(0, 4));
  return Number.isFinite(annee) && annee > 0 ? Math.min(ligue.saison, annee + 1) : ligue.saison;
}

export function publier(ligue: Ligue, a: Omit<Actu, 'id' | 'saison' | 'jour'> & { jour?: number }, options: { notifier?: boolean } = {}): Actu {
  const liste = (ligue.actualites ??= []);
  const jour = a.jour ?? ligue.jour;
  const saison = saisonCalendrier(ligue);
  const actu: Actu = { ...a, id: `${saison}-${jour}-${liste.length}-${hacher(a.titre) % 10000}`, saison, jour };
  if (!actu.corps && (actu.importance >= 2 || actu.type === 'article') && actu.type !== 'presse') {
    const corps = redigerCorps(ligue, actu);
    if (corps.length) actu.corps = corps;
  }
  liste.push(actu);
  // Ce qui touche ton équipe arrive aussi dans ta boîte de réception.
  const cat: CatNotif | null =
    actu.type === 'rumeur'
      ? 'rumeur'
      : actu.type === 'transaction'
        ? 'transaction'
        : actu.type === 'evenement'
          ? 'info'
          : actu.type === 'performance' && actu.importance >= 2
            ? 'info'
            : null;
  if (cat && options.notifier !== false && actu.equipes.includes(ligue.equipeJoueur))
    notifier(ligue, {
      cat,
      titre: actu.titre,
      texte: actu.corps?.[0] ?? actu.texte,
      // Le joueur dont parle le titre (dans un échange, le premier de la liste n'est pas forcément le bon).
      joueurId: actu.joueurs.find((id) => ligue.joueurs[id] && actu.titre.includes(ligue.joueurs[id].nom)) ?? actu.joueurs[0],
      page: cat === 'transaction' ? 'transactions' : actu.corps ? 'actualites' : undefined,
      actuId: actu.id,
    });
  if (liste.length > MAX_ACTUS) {
    // On garde en priorité les gros titres et les actus de ton équipe.
    const moi = ligue.equipeJoueur;
    const jetable = liste.findIndex((x) => x.importance === 1 && !x.equipes.includes(moi));
    liste.splice(jetable >= 0 ? jetable : 0, 1);
  }
  return actu;
}

const nomEq = (ligue: Ligue, id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;
const villeEq = (ligue: Ligue, id: string) => {
  const e = ligue.equipes.find((x) => x.id === id);
  return e ? `${e.ville} ${e.nom}` : id;
};
const millions = (x: number) => `${(x / 1e6).toFixed(1).replace('.', ',')} M$`;
const choisir = <T>(rng: Aleatoire, l: T[]): T => l[Math.floor(rng.suivant() * l.length)];

/** Ce qui s'est passé pendant une journée simulée. */
export interface Journee {
  jour: number;
  resultats: ResultatMatch[];
  /** joueurs déjà blessés avant la journée */
  blessesAvant: Set<string>;
  /** taille de ligue.transactions avant la journée */
  transactionsAvant: number;
  allStarJoue: boolean;
}

function score(r: ResultatMatch, equipe: string) {
  const dom = r.domicile === equipe;
  return { pour: dom ? r.scoreDom : r.scoreExt, contre: dom ? r.scoreExt : r.scoreDom, adv: dom ? r.exterieur : r.domicile };
}

function tirs(l: LigneStats) {
  return `${l.fgm}/${l.fga} au tir${l.tpa ? `, ${l.tpm}/${l.tpa} à 3 pts` : ''}`;
}

/** La meilleure performance individuelle d'un match, si elle mérite un article. */
function performance(ligue: Ligue, r: ResultatMatch): Omit<Actu, 'id' | 'saison' | 'jour'> | null {
  let meilleure: { l: LigneStats; poids: number; titre: string; imp: 1 | 2 | 3 } | null = null;
  for (const l of r.box) {
    const j = ligue.joueurs[l.joueurId];
    if (!j) continue;
    const reb = l.oreb + l.dreb;
    const dix = [l.pts, reb, l.ast, l.stl, l.blk].filter((x) => x >= 10).length;
    let c: { poids: number; titre: string; imp: 1 | 2 | 3 } | null = null;
    if (l.pts >= 60) c = { poids: 100 + l.pts, titre: `Historique : ${j.nom} inscrit ${l.pts} points !`, imp: 3 };
    else if (l.pts >= 50) c = { poids: 80 + l.pts, titre: `${j.nom} explose la barre des 50 points (${l.pts})`, imp: 3 };
    else if (dix >= 4) c = { poids: 95, titre: `Quadruple-double pour ${j.nom} !`, imp: 3 };
    else if (l.pts >= 40) c = { poids: 40 + l.pts, titre: `Soirée à ${l.pts} points pour ${j.nom}`, imp: l.pts >= 45 ? 2 : 1 };
    else if (dix >= 3 && l.pts >= 20)
      c = { poids: 50 + l.pts, titre: `Triple-double de ${j.nom} : ${l.pts} pts, ${reb} rbd, ${l.ast} pd`, imp: l.pts >= 30 ? 2 : 1 };
    else if (reb >= 22) c = { poids: 45 + reb, titre: `${j.nom} domine la raquette : ${reb} rebonds`, imp: 1 };
    else if (l.ast >= 17) c = { poids: 45 + l.ast, titre: `Récital de ${j.nom} : ${l.ast} passes décisives`, imp: 1 };
    else if (l.blk >= 8) c = { poids: 45 + l.blk, titre: `${j.nom} ferme le cercle : ${l.blk} contres`, imp: 1 };
    else if (l.tpm >= 10) c = { poids: 45 + l.tpm, titre: `Festival à 3 points : ${l.tpm} paniers primés pour ${j.nom}`, imp: 2 };
    if (c && (!meilleure || c.poids > meilleure.poids)) meilleure = { l, ...c };
  }
  if (!meilleure) return null;
  const { l } = meilleure;
  const j = ligue.joueurs[l.joueurId];
  const s = score(r, l.equipeId);
  const issue = s.pour > s.contre ? 'la victoire' : 'la défaite';
  return {
    type: 'performance',
    titre: meilleure.titre,
    texte: `${j.nom} (${nomEq(ligue, l.equipeId)}) termine avec ${l.pts} points, ${l.oreb + l.dreb} rebonds et ${l.ast} passes (${tirs(l)}) dans ${issue} contre les ${nomEq(ligue, s.adv)}, ${s.pour}-${s.contre}.`,
    equipes: [l.equipeId, s.adv],
    joueurs: [l.joueurId],
    importance: meilleure.imp,
  };
}

/** Résultat d'un match de ton équipe. */
function resumeMonMatch(ligue: Ligue, r: ResultatMatch, rng: Aleatoire): Omit<Actu, 'id' | 'saison' | 'jour'> {
  const moi = ligue.equipeJoueur;
  const s = score(r, moi);
  const victoire = s.pour > s.contre;
  const ecart = Math.abs(s.pour - s.contre);
  const top = [...r.box].filter((l) => l.equipeId === moi).sort((a, b) => b.pts - a.pts)[0];
  const nomTop = top ? ligue.joueurs[top.joueurId]?.nom : undefined;
  const lieu = r.domicile === moi ? 'à domicile' : 'à l’extérieur';
  const titre = victoire
    ? ecart >= 20
      ? choisir(rng, [`Démonstration des ${nomEq(ligue, moi)} face aux ${nomEq(ligue, s.adv)}`, `Les ${nomEq(ligue, moi)} écrasent les ${nomEq(ligue, s.adv)}`])
      : ecart <= 3
        ? `Victoire au finish des ${nomEq(ligue, moi)} contre les ${nomEq(ligue, s.adv)}`
        : `Les ${nomEq(ligue, moi)} s’imposent face aux ${nomEq(ligue, s.adv)}`
    : ecart >= 20
      ? `Lourde défaite des ${nomEq(ligue, moi)} contre les ${nomEq(ligue, s.adv)}`
      : ecart <= 3
        ? `Les ${nomEq(ligue, moi)} craquent dans les dernières secondes`
        : `Les ${nomEq(ligue, moi)} s’inclinent face aux ${nomEq(ligue, s.adv)}`;
  return {
    type: 'match',
    titre,
    texte: `${victoire ? 'Victoire' : 'Défaite'} ${lieu} ${s.pour}-${s.contre}${r.quartsDom.length > 4 ? ' après prolongation' : ''}.${top && nomTop ? ` Meilleur marqueur : ${nomTop} (${top.pts} pts).` : ''}`,
    equipes: [moi, s.adv],
    joueurs: top ? [top.joueurId] : [],
    importance: r.phase === 'playoffs' ? 2 : 1,
  };
}

/** Série en cours (victoires > 0, défaites < 0) d'une équipe en saison régulière. */
export function serieEnCours(ligue: Ligue, equipe: string): number {
  const matchs = Object.values(ligue.resultats)
    .filter((r) => r.phase === 'saison' && (r.domicile === equipe || r.exterieur === equipe))
    .sort((a, b) => b.jour - a.jour);
  let n = 0;
  for (const r of matchs) {
    const s = score(r, equipe);
    const v = s.pour > s.contre;
    if (n === 0) n = v ? 1 : -1;
    else if (v === n > 0) n += v ? 1 : -1;
    else break;
  }
  return n;
}

/** Bilan (v, d) en saison régulière. */
function bilan(ligue: Ligue, equipe: string) {
  let v = 0;
  let d = 0;
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison' || (r.domicile !== equipe && r.exterieur !== equipe)) continue;
    const s = score(r, equipe);
    if (s.pour > s.contre) v++;
    else d++;
  }
  return { v, d };
}

const PALIERS_VICTOIRES = [7, 10, 13, 16, 20];
const PALIERS_DEFAITES = [7, 10, 14, 18];

/** Publie les transactions pas encore annoncées (y compris les échanges que tu fais entre deux journées). */
export function publierTransactionsEnAttente(ligue: Ligue, depuis?: number): void {
  const n = ligue.transactions.length;
  const fin = Math.min(depuis ?? n, n);
  const marque = Math.min(ligue.transactionsPubliees ?? fin, fin);
  // Échanges récents faits hors des journées (par toi), pas encore annoncés ; puis tout ce qui s'est passé pendant la journée.
  const enRetard = ligue.transactions
    .slice(marque, fin)
    .filter((t) => t.type === 'trade' && t.saison === ligue.saison && (t.echange?.jour ?? -99) >= ligue.jour - 3);
  transactionsDuJour(ligue, [...enRetard, ...ligue.transactions.slice(fin)]);
  ligue.transactionsPubliees = n;
}

function transactionsDuJour(ligue: Ligue, nouvelles: Transaction[]) {
  const vus = new Set<string>();
  const moi = ligue.equipeJoueur;
  for (const t of nouvelles) {
    if (t.type === 'trade') {
      if (vus.has(t.texte)) continue;
      vus.add(t.texte);
      const lies = nouvelles.filter((x) => x.texte === t.texte);
      const joueurs = lies.map((x) => x.joueurId).filter(Boolean);
      const equipes = [...new Set(lies.map((x) => x.equipeId))];
      const star = joueurs
        .map((id) => ligue.joueurs[id])
        .filter(Boolean)
        .sort((a, b) => b.general - a.general)[0];
      const imp = star && star.general >= 82 ? 3 : star && star.general >= 74 ? 2 : 1;
      publier(ligue, {
        type: 'transaction',
        titre: star ? `${star.nom} change d’équipe : direction ${nomEq(ligue, star.equipeId)}` : 'Échange de choix de draft',
        texte: t.texte,
        equipes,
        joueurs,
        importance: equipes.includes(moi) ? (Math.max(2, imp) as 2 | 3) : imp,
      });
    } else if (t.type === 'signature' && (t.salaire ?? 0) >= 15e6) {
      publier(ligue, {
        type: 'transaction',
        titre: `${t.nom} s’engage avec les ${nomEq(ligue, t.equipeId)}`,
        texte: `${t.texte}${t.salaire ? ` Montant : ${millions(t.salaire)} par saison.` : ''}`,
        equipes: [t.equipeId],
        joueurs: [t.joueurId],
        importance: (t.salaire ?? 0) >= 35e6 ? 3 : 2,
      });
    }
  }
}

function playoffs(ligue: Ligue, j: Journee) {
  const moi = ligue.equipeJoueur;
  const ids = new Set(j.resultats.filter((r) => r.phase === 'playoffs').map((r) => r.id));
  for (const s of ligue.series) {
    if (!s.vainqueur || !ids.has(s.matchs[s.matchs.length - 1])) continue;
    const perdant = s.vainqueur === s.haut ? s.bas : s.haut;
    const vg = Math.max(s.vHaut, s.vBas);
    const vp = Math.min(s.vHaut, s.vBas);
    const tour = s.tour === 4 ? `Finales ${LIGUE}` : s.tour === 3 ? 'finale de conférence' : s.tour === 2 ? 'demi-finale de conférence' : '1er tour';
    const exploit = s.vainqueur === s.bas && s.seedBas - s.seedHaut >= 3 ? ' Énorme surprise !' : '';
    publier(ligue, {
      type: s.tour === 4 ? 'evenement' : 'match',
      titre:
        s.tour === 4
          ? `Les ${villeEq(ligue, s.vainqueur)} sont champions ${LIGUE} !`
          : `Les ${nomEq(ligue, s.vainqueur)} éliminent les ${nomEq(ligue, perdant)} (${vg}-${vp})`,
      texte: `${tour} : victoire ${vg}-${vp} des ${nomEq(ligue, s.vainqueur)} face aux ${nomEq(ligue, perdant)}.${exploit}`,
      corps: s.tour === 4 ? corpsChampion(ligue, s) : corpsSerie(ligue, s),
      equipes: [s.vainqueur, perdant],
      joueurs: [],
      importance: s.tour >= 3 || s.vainqueur === moi || perdant === moi ? 3 : 2,
    });
  }
}

/** Article hebdomadaire d'un magazine : portrait, reportage ou classement des équipes. */
function article(ligue: Ligue, rng: Aleatoire, jour: number) {
  const media = MEDIAS[(Math.floor(jour / 7) + ligue.saison) % MEDIAS.length];
  // Portrait toutes les 5 semaines, reportage de temps en temps, power ranking le reste du temps.
  const semaine = Math.floor(jour / 7) % 5;
  const genre = semaine === 0 ? 0 : semaine === 2 ? 1 : 2;
  const qualifies = Object.values(ligue.stats.saison).filter((s) => s.mj >= 8 && ligue.joueurs[s.joueurId]);
  if (genre === 0 && qualifies.length) {
    // Portrait : un joueur en grande forme, de préférence pas toujours le même.
    const deja = new Set((ligue.actualites ?? []).filter((a) => a.saison === saisonCalendrier(ligue) && a.type === 'article').flatMap((a) => a.joueurs));
    const candidats = qualifies
      .map((s) => ({ s, j: ligue.joueurs[s.joueurId], m: moyennes(s) }))
      .filter((x) => !deja.has(x.j.id))
      .sort((a, b) => b.m.pts + b.m.reb * 0.7 + b.m.ast + b.j.forme * 1.5 - (a.m.pts + a.m.reb * 0.7 + a.m.ast + a.j.forme * 1.5));
    const c = candidats[Math.floor(rng.suivant() * Math.min(6, candidats.length))];
    if (!c) return;
    const { j, m } = c;
    const angle =
      j.age <= 22
        ? `À ${j.age} ans, il fait déjà partie des joueurs qui comptent.`
        : j.age >= 33
          ? `À ${j.age} ans, il refuse de vieillir et continue de peser sur chaque match.`
          : j.pays && j.pays !== 'US'
            ? `Venu de l’étranger, il est devenu un pilier de son équipe.`
            : `Il traverse la meilleure période de sa saison.`;
    publier(ligue, {
      type: 'article',
      titre: `Portrait : ${j.nom}, ${choisir(rng, ['l’homme en forme', 'la confirmation', 'au sommet de son art', 'l’arme fatale'])}`,
      texte: `${angle} Sur ${m.mj} matchs, ${j.nom} tourne à ${m.pts.toFixed(1).replace('.', ',')} points, ${m.reb.toFixed(1).replace('.', ',')} rebonds et ${m.ast.toFixed(1).replace('.', ',')} passes avec les ${nomEq(ligue, j.equipeId)}. ${choisir(rng, ['Ses coéquipiers parlent d’un leader discret.', 'Son entraîneur loue son travail à l’entraînement.', 'Les scouts adverses préparent des plans spécifiques pour lui.'])}`,
      equipes: [j.equipeId],
      joueurs: [j.id],
      importance: 2,
      media: media.media,
      auteur: media.journaliste,
    });
    return;
  }
  const prev = ligue.previsions.find((p) => p.saison === ligue.saison);
  if (genre === 1 && prev) {
    // Reportage : l'équipe qui surprend le plus par rapport aux prévisions de début de saison.
    const attendu: Record<string, number> = {};
    // Pas deux reportages sur la même équipe à moins d'un mois d'intervalle.
    const recents = new Set(
      (ligue.actualites ?? [])
        .filter((a) => a.type === 'article' && a.saison === ligue.saison && a.titre.startsWith('Reportage') && jour - a.jour < 30)
        .flatMap((a) => a.equipes),
    );
    for (const l of [...prev.classements.Est, ...prev.classements.Ouest]) attendu[l.equipeId] = l.victoires;
    const mpe = Math.max(1, Math.round((ligue.calendrier.filter((m) => m.phase === 'saison').length * 2) / ligue.equipes.length));
    const ecarts = ligue.equipes
      .map((e) => {
        const b = bilan(ligue, e.id);
        const n = b.v + b.d;
        return { e, b, ecart: n ? b.v / n - (attendu[e.id] ?? mpe / 2) / mpe : 0 };
      })
      .filter((x) => x.b.v + x.b.d >= 10 && !recents.has(x.e.id))
      .sort((a, b) => Math.abs(b.ecart) - Math.abs(a.ecart));
    const x = ecarts[0];
    if (!x || Math.abs(x.ecart) < 0.1) return;
    const bon = x.ecart > 0;
    publier(ligue, {
      type: 'article',
      titre: bon
        ? `Reportage : comment les ${nomEq(ligue, x.e.id)} ont fait mentir les pronostics`
        : `Reportage : rien ne va plus chez les ${nomEq(ligue, x.e.id)}`,
      texte: bon
        ? `Annoncés à ${attendu[x.e.id]} victoires, les ${villeEq(ligue, x.e.id)} affichent un bilan de ${x.b.v}-${x.b.d}. Au cœur du vestiaire, on parle d’un groupe soudé et d’un plan de jeu clair.`
        : `Annoncés à ${attendu[x.e.id]} victoires, les ${villeEq(ligue, x.e.id)} pointent à ${x.b.v}-${x.b.d}. En coulisses, les questions se multiplient sur l’effectif et sur la direction.`,
      equipes: [x.e.id],
      joueurs: [],
      importance: 2,
      media: media.media,
      auteur: media.journaliste,
    });
    return;
  }
  // Power ranking : les 5 meilleures équipes par bilan et différentiel.
  const tableau = ligue.equipes
    .map((e) => {
      const b = bilan(ligue, e.id);
      let diff = 0;
      for (const r of Object.values(ligue.resultats))
        if (r.phase === 'saison' && (r.domicile === e.id || r.exterieur === e.id)) {
          const s = score(r, e.id);
          diff += s.pour - s.contre;
        }
      const n = Math.max(1, b.v + b.d);
      return { id: e.id, b, note: b.v / n + diff / n / 40 };
    })
    .sort((a, b) => b.note - a.note);
  if (tableau[0].b.v + tableau[0].b.d < 5) return;
  publier(ligue, {
    type: 'article',
    titre: `Power ranking : les ${nomEq(ligue, tableau[0].id)} en tête`,
    texte: tableau
      .slice(0, 5)
      .map((t, i) => `${i + 1}. ${nomEq(ligue, t.id)} (${t.b.v}-${t.b.d})`)
      .join(' · '),
    equipes: tableau.slice(0, 5).map((t) => t.id),
    joueurs: [],
    importance: 1,
    media: media.media,
    auteur: media.journaliste,
  });
}

/** Rumeurs : stars d'équipes en difficulté, joueurs mécontents de ton équipe. */
function rumeurs(ligue: Ligue, rng: Aleatoire) {
  const moi = ligue.equipeJoueur;
  const media = MEDIAS[Math.floor(rng.suivant() * MEDIAS.length)];
  // Un joueur de ton équipe au moral au plus bas fait parler de lui.
  const mecontent = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === moi && j.moral < 35 && j.general >= 70)
    .sort((a, b) => a.moral - b.moral)[0];
  const deja = (id: string) =>
    (ligue.actualites ?? []).some((a) => a.type === 'rumeur' && a.saison === saisonCalendrier(ligue) && a.joueurs.includes(id) && ligue.jour - a.jour < 20);
  if (mecontent && !deja(mecontent.id) && rng.chance(0.25)) {
    publier(ligue, {
      type: 'rumeur',
      titre: `${mecontent.nom} serait mécontent de sa situation`,
      texte: `Selon ${media.media}, l’entourage de ${mecontent.nom} s’agace de son rôle chez les ${nomEq(ligue, moi)}. Une discussion avec le coach semble inévitable.`,
      equipes: [moi],
      joueurs: [mecontent.id],
      importance: 2,
      media: media.media,
      auteur: media.journaliste,
    });
    return;
  }
  if (!rng.chance(0.04)) return;
  const candidats = ligue.equipes
    .map((e) => ({ e, b: bilan(ligue, e.id) }))
    .filter((x) => x.b.v + x.b.d >= 20 && x.b.v / (x.b.v + x.b.d) < 0.35 && saisonsRatees(ligue, x.e.id) >= 1)
    .flatMap((x) =>
      Object.values(ligue.joueurs)
        .filter((j) => j.equipeId === x.e.id && j.general >= 76 && j.age >= 25 && !deja(j.id))
        .map((j) => ({ j, e: x.e })),
    );
  if (!candidats.length) return;
  const c = choisir(rng, candidats);
  const pretendant = choisir(
    rng,
    ligue.equipes
      .filter((e) => e.id !== c.e.id)
      .sort((a, b) => bilan(ligue, b.id).v - bilan(ligue, a.id).v)
      .slice(0, 8),
  );
  publier(ligue, {
    type: 'rumeur',
    titre: `${c.j.nom} sur le marché des transferts ?`,
    texte: `D’après ${media.media}, les ${nomEq(ligue, c.e.id)} écouteraient les offres pour ${c.j.nom}. Les ${nomEq(ligue, pretendant.id)} seraient intéressés.`,
    equipes: [c.e.id, pretendant.id],
    joueurs: [c.j.id],
    importance: 1,
    media: media.media,
    auteur: media.journaliste,
  });
}

/** Génère toutes les actualités d'une journée simulée. */
export function genererActualites(ligue: Ligue, j: Journee): void {
  const rng = new Aleatoire(hacher(`actu-${ligue.id}-${ligue.saison}-${j.jour}`));
  const moi = ligue.equipeJoueur;
  for (const r of j.resultats) {
    if (r.domicile === moi || r.exterieur === moi) publier(ligue, { ...resumeMonMatch(ligue, r, rng), jour: j.jour });
    const p = performance(ligue, r);
    if (p) publier(ligue, { ...p, jour: j.jour });
  }
  // Nouvelles blessures sérieuses.
  for (const jr of Object.values(ligue.joueurs)) {
    if (!jr.blessure || j.blessesAvant.has(jr.id)) continue;
    const jours = jr.blessure.joursRestants;
    const mien = jr.equipeId === moi;
    if (!(jours >= 10 && (jr.general >= 74 || mien)) && !(mien && jours >= 3)) continue;
    const duree = jours >= 120 ? 'pour le reste de la saison' : jours >= 30 ? `environ ${Math.round(jours / 7)} semaines` : `environ ${jours} jours`;
    publier(ligue, {
      type: 'blessure',
      jour: j.jour,
      titre: jours >= 120 ? `Coup dur : saison terminée pour ${jr.nom}` : `${jr.nom} blessé (${jr.blessure.nom.toLowerCase()})`,
      texte: `${jr.nom} (${nomEq(ligue, jr.equipeId)}) souffre d’une ${jr.blessure.nom.toLowerCase()}. Absence prévue : ${duree}.`,
      equipes: [jr.equipeId],
      joueurs: [jr.id],
      importance: jours >= 120 && jr.general >= 78 ? 3 : jours >= 20 || mien ? 2 : 1,
    });
  }
  publierTransactionsEnAttente(ligue, j.transactionsAvant);
  // Séries de victoires et de défaites.
  const ontJoue = new Set(j.resultats.filter((r) => r.phase === 'saison').flatMap((r) => [r.domicile, r.exterieur]));
  for (const id of ontJoue) {
    const s = serieEnCours(ligue, id);
    if (s > 0 && PALIERS_VICTOIRES.includes(s))
      publier(ligue, {
        type: 'serie',
        jour: j.jour,
        titre: `Les ${nomEq(ligue, id)} enchaînent ${s} victoires`,
        texte: `Les ${villeEq(ligue, id)} restent sur ${s} succès de suite. ${s >= 13 ? 'Toute la ligue en parle.' : 'La dynamique est lancée.'}`,
        equipes: [id],
        joueurs: [],
        importance: s >= 13 || id === moi ? 2 : 1,
      });
    if (s < 0 && PALIERS_DEFAITES.includes(-s))
      publier(ligue, {
        type: 'serie',
        jour: j.jour,
        titre: `Les ${nomEq(ligue, id)} s’enfoncent : ${-s} défaites de suite`,
        texte: `Les ${villeEq(ligue, id)} n’ont plus gagné depuis ${-s} matchs. ${id === moi ? 'Le proprio et les fans attendent une réaction.' : 'La pression monte sur le coach.'}`,
        equipes: [id],
        joueurs: [],
        importance: id === moi ? 2 : 1,
      });
  }
  playoffs(ligue, j);
  if (j.allStarJoue) {
    const a = ligue.allStar?.find((x) => x.saison === ligue.saison);
    if (a) {
      const mvp = ligue.joueurs[a.match.mvp];
      publier(ligue, {
        type: 'evenement',
        jour: j.jour,
        titre: `All-Star Game : ${a.match.nomA} ${a.match.scoreA}-${a.match.scoreB} ${a.match.nomB}${mvp ? `, ${mvp.nom} MVP` : ''}`,
        texte: `${ligue.joueurs[a.troisPoints.vainqueur]?.nom ?? '?'} remporte le concours à 3 points et ${ligue.joueurs[a.dunk.vainqueur]?.nom ?? '?'} le concours de dunk.`,
        equipes: [],
        joueurs: [a.match.mvp, a.troisPoints.vainqueur, a.dunk.vainqueur].filter(Boolean),
        importance: 3,
      });
    }
  }
  if (ligue.phase === 'saison' && j.jour > 0 && j.jour % 7 === 3) article(ligue, rng, j.jour);
  if (ligue.phase === 'saison' && j.jour > 10) rumeurs(ligue, rng);
}

/** Fin des playoffs : les awards sont annoncés pendant la cérémonie (pas de fuite avant). */
export function actusFinDeSaison(_ligue: Ligue): void {}

/** Article d'une récompense individuelle, publié quand la cérémonie la dévoile (une seule fois). */
export function publierAward(ligue: Ligue, a: ResultatAward): void {
  if (a.equipes || !a.votes[0] || a.saison !== ligue.saison) return;
  const titre = titreAward(ligue, a);
  if ((ligue.actualites ?? []).some((x) => x.saison === saisonCalendrier(ligue) && x.titre === titre)) return;
  const v = a.votes[0];
  publier(ligue, {
    type: 'evenement',
    titre,
    texte: `${v.nom} (${nomEq(ligue, v.equipeId)}) : ${v.stats}.`,
    corps: corpsAward(ligue, a),
    equipes: [v.equipeId],
    joueurs: ['coach', 'gm'].includes(a.type) ? [] : [v.id],
    importance: a.type === 'mvp' ? 3 : 2,
  });
}

/** Toutes les récompenses de la saison (si la cérémonie a été passée). */
export function publierAwards(ligue: Ligue): void {
  const ordre = ['sixieme', 'mip', 'roy', 'coach', 'gm', 'dpoy', 'mvp'];
  for (const t of ordre) {
    const a = (ligue.awards ?? []).find((x) => x.saison === ligue.saison && x.type === t);
    if (a) publierAward(ligue, a);
  }
  // Tes joueurs sur le podium : le message arrive une fois les résultats dévoilés (jamais avant, pas de spoiler).
  for (const a of (ligue.awards ?? []).filter((x) => x.saison === ligue.saison && !x.equipes)) {
    const i = a.votes.slice(0, 3).findIndex((v) => v.equipeId === ligue.equipeJoueur);
    if (i < 0) continue;
    const v = a.votes[i];
    const titre = i === 0 ? `${v.nom} élu : ${INFOS_AWARD[a.type].nom}` : `${v.nom} ${i + 1}e au vote : ${INFOS_AWARD[a.type].court}`;
    if ((ligue.notifications ?? []).some((n) => n.saison === ligue.saison && n.titre === titre)) continue;
    notifier(ligue, {
      cat: 'recompense',
      titre,
      texte: `${v.nom} termine ${i === 0 ? '1er' : `${i + 1}e`} du vote ${INFOS_AWARD[a.type].nom} (${v.stats}).`,
      page: 'recompenses',
      onglet: a.type,
    });
  }
}

/** Début de saison : bilan du mercato estival (plus gros contrats et trades de l'été). */
export function actusDebutSaison(ligue: Ligue): void {
  const hote = ligue.equipes.find((e) => e.id === villeAllStar(ligue, ligue.saison));
  if (hote) {
    publier(ligue, {
      type: 'evenement',
      titre: `${COMMISSAIRE} : l’All-Star Weekend aura lieu à ${hote.ville}`,
      texte: `Le commissaire de la ${LIGUE} a confirmé que ${hote.ville} et les ${hote.nom} accueilleront le All-Star Weekend en février.`,
      equipes: [hote.id],
      joueurs: [],
      importance: 1,
    });
  }
  const ete = ligue.transactions.filter((t) => t.saison === ligue.saison);
  const signatures = ete
    .filter((t) => t.type === 'signature' && (t.salaire ?? 0) > 0 && ligue.joueurs[t.joueurId])
    .sort((a, b) => (b.salaire ?? 0) - (a.salaire ?? 0))
    .slice(0, 5);
  if (signatures.length) {
    const media = MEDIAS[ligue.saison % MEDIAS.length];
    publier(ligue, {
      type: 'article',
      jour: 0,
      titre: 'Bilan de l’été : les plus gros contrats de la free agency',
      texte: signatures.map((t) => `${t.nom} → ${nomEq(ligue, t.equipeId)} (${millions(t.salaire ?? 0)}/an)`).join(' · '),
      equipes: [...new Set(signatures.map((t) => t.equipeId))],
      joueurs: signatures.map((t) => t.joueurId),
      importance: 2,
      media: media.media,
      auteur: media.journaliste,
    });
  }
  const prev = ligue.previsions.find((p) => p.saison === ligue.saison);
  if (prev)
    publier(ligue, {
      type: 'article',
      jour: 0,
      titre: `Pronostics : les ${nomEq(ligue, prev.champion)} favoris pour le titre`,
      texte: prev.commentaireChampion,
      equipes: [prev.champion, prev.finaliste],
      joueurs: [],
      importance: 2,
      media: MEDIAS.find((m) => m.id === prev.mediaId)?.media,
    });
}

/** Actualités filtrées, les plus récentes d'abord. */
export function filActualites(ligue: Ligue, filtre: { type?: TypeActu; equipe?: string; joueur?: string; importanceMin?: number } = {}): Actu[] {
  // Les plus récentes d'abord ; le même jour, la dernière publiée passe devant.
  return (ligue.actualites ?? [])
    .map((a, i) => ({ a, i }))
    .filter(
      ({ a }) =>
        (!filtre.type || a.type === filtre.type) &&
        (!filtre.equipe || a.equipes.includes(filtre.equipe)) &&
        (!filtre.joueur || a.joueurs.includes(filtre.joueur)) &&
        a.importance >= (filtre.importanceMin ?? 1),
    )
    .sort((x, y) => y.a.saison - x.a.saison || y.a.jour - x.a.jour || y.i - x.i)
    .map(({ a }) => a);
}

/**
 * La une : le gros titre le plus récent s'il date de moins de 10 jours, sinon l'article important le plus récent
 * des 3 derniers jours. Jamais une vieille actu qui traîne.
 */
export function actuALaUne(ligue: Ligue): Actu | undefined {
  const saison = saisonCalendrier(ligue);
  const recentes = (min: number, jours: number) =>
    filActualites(ligue, { importanceMin: min }).find((a) => a.saison === saison && ligue.jour - a.jour <= jours && a.jour <= ligue.jour + 1);
  return recentes(3, 10) ?? recentes(2, 3);
}

/**
 * Une grosse nouvelle, digne de la couverture du magazine : gros titre, star transférée, longue blessure d'une star,
 * grand portrait d'un des meilleurs joueurs.
 */
export function grosseNouvelle(ligue: Ligue, a: Actu): boolean {
  if (a.type === 'match' || a.type === 'serie') return false;
  if (a.importance >= 3) return !a.titre.startsWith('Joueurs de la semaine');
  if (a.importance < 2) return false;
  const niveau = Math.max(0, ...a.joueurs.map((id) => ligue.joueurs[id]?.general ?? 0));
  if (a.type === 'blessure') return niveau >= 85;
  return a.type === 'article' && a.titre.startsWith('Portrait') && niveau >= 85;
}

/** La couverture du magazine sur l'accueil : une grosse nouvelle des 2 derniers jours, sinon rien (l'accueil montre la presse). */
export function couvertureDuJour(ligue: Ligue): Actu | undefined {
  const saison = saisonCalendrier(ligue);
  const grosses = filActualites(ligue, { importanceMin: 2 }).filter(
    (a) => a.saison === saison && a.jour <= ligue.jour + 1 && ligue.jour - a.jour <= 2 && grosseNouvelle(ligue, a),
  );
  if (!grosses.length) return undefined;
  // Le jour même passe d'abord ; à égalité, la couverture change d'un jour à l'autre.
  const recentes = grosses.filter((a) => a.jour === grosses[0].jour);
  return recentes[ligue.jour % recentes.length];
}

/** Parties existantes : les news de l'intersaison rangées par erreur dans la saison suivante reviennent dans la leur. */
export function corrigerSaisonActus(ligue: Ligue): void {
  if (!['saison', 'playin', 'playoffs'].includes(ligue.phase)) return;
  for (const a of ligue.actualites ?? []) if (a.saison === ligue.saison && a.jour > ligue.jour + 1) a.saison--;
}

// ---------------------------------------------------------------------------------------------
// Articles complets : ce qu'on lit en cliquant sur « Lire l'article ». Tout part des vrais chiffres
// de la partie au moment de la publication (stats du joueur, bilan et classement de l'équipe).

const v1 = (x: number) => x.toFixed(1).replace('.', ',');

function bilanEquipe(ligue: Ligue, id: string): { v: number; d: number; rang: number; conf: string; serie: string } | null {
  const e = ligue.equipes.find((x) => x.id === id);
  if (!e) return null;
  const res = Object.values(ligue.resultats)
    .filter((r) => r.phase === 'saison' && (r.domicile === id || r.exterieur === id))
    .sort((a, b) => a.jour - b.jour);
  if (!res.length) return null;
  const gagne = (r: ResultatMatch) => r.scoreDom > r.scoreExt === (r.domicile === id);
  const v = res.filter(gagne).length;
  const pct = (eid: string) => {
    const l = Object.values(ligue.resultats).filter((r) => r.phase === 'saison' && (r.domicile === eid || r.exterieur === eid));
    return l.length ? l.filter((r) => r.scoreDom > r.scoreExt === (r.domicile === eid)).length / l.length : 0;
  };
  const rang = ligue.equipes.filter((x) => x.conference === e.conference && pct(x.id) > pct(id)).length + 1;
  let n = 0;
  const dernier = gagne(res[res.length - 1]);
  for (let i = res.length - 1; i >= 0 && gagne(res[i]) === dernier; i--) n++;
  return { v, d: res.length - v, rang, conf: e.conference, serie: n >= 3 ? `${n} ${dernier ? 'victoires' : 'défaites'} de suite` : '' };
}

export function redigerCorps(ligue: Ligue, a: Pick<Actu, 'type' | 'titre' | 'texte' | 'equipes' | 'joueurs'>): string[] {
  const rng = new Aleatoire(hacher(a.titre + ligue.saison));
  const p: string[] = [];
  // Les joueurs concernés, avec leurs chiffres.
  for (const id of a.joueurs.slice(0, 2)) {
    const j = ligue.joueurs[id];
    if (!j) continue;
    const s = ligue.stats.saison[id];
    if (s?.mj) {
      const m = moyennes(s);
      p.push(
        `${choisir(rng, ['Les chiffres parlent d’eux-mêmes', 'Sur le terrain, c’est limpide', 'Depuis le début de la saison'])} : ${j.nom} (${j.age} ans, ${j.poste}) tourne à ${v1(m.pts)} points, ${v1(m.reb)} rebonds et ${v1(m.ast)} passes en ${m.mj} match${m.mj > 1 ? 's' : ''}, à ${v1(m.fgPct * 100)} % au tir${m.tpPct > 0 ? ` et ${v1(m.tpPct * 100)} % à 3 points` : ''}, en ${v1(m.min)} minutes par soir.`,
      );
    } else if (j.reference?.pts !== undefined) {
      p.push(
        `${j.nom} (${j.age} ans, ${j.poste}) sort d’une saison à ${v1(j.reference.pts)} points, ${v1(j.reference.reb)} rebonds et ${v1(j.reference.pas)} passes de moyenne.`,
      );
    }
  }
  // L'équipe : bilan, classement, dynamique.
  const eq = a.equipes[0];
  const b = eq ? bilanEquipe(ligue, eq) : null;
  if (eq && b) {
    const position = b.rang <= 6 ? 'en position de playoffs directs' : b.rang <= 10 ? 'dans la zone du play-in' : 'loin du compte pour l’instant';
    p.push(
      `Côté collectif, les ${nomEq(ligue, eq)} affichent un bilan de ${b.v}-${b.d}, ${b.rang === 1 ? '1ers' : `${b.rang}es`} de la conférence ${b.conf}, ${position}.${b.serie ? ` Ils restent sur ${b.serie}.` : ''}`,
    );
  }
  // Le ton de l'article selon le sujet.
  const suite: Partial<Record<TypeActu, string[]>> = {
    blessure: [
      'Le staff médical se veut prudent : pas question de brûler les étapes, quitte à laisser filer quelques matchs.',
      'Dans le vestiaire, on serre les rangs. « On a connu pire, on va trouver des solutions », confie un cadre de l’équipe.',
    ],
    transaction: [
      'Reste à savoir comment l’effectif digérera ce mouvement. Les premières semaines diront si le pari était le bon.',
      'En interne, on parle d’un mouvement mûrement réfléchi. Les observateurs, eux, attendent de voir sur le terrain.',
    ],
    rumeur: [
      'Rien n’est fait, insistent nos sources, mais les discussions sont réelles et pourraient s’accélérer à l’approche de la deadline.',
      'Officiellement, personne ne commente. En coulisses, les téléphones chauffent.',
    ],
    performance: [
      '« Quand il est dans cette zone, il n’y a pas grand-chose à faire », soufflait un adversaire après la rencontre.',
      'Une soirée de plus qui alimente le débat sur sa place parmi les meilleurs joueurs de la ligue.',
    ],
    serie: [
      'La dynamique est là. Reste à la faire durer quand le calendrier se corsera.',
      'Dans ce genre de séquence, la confiance fait autant que la tactique.',
    ],
    match: ['Une victoire qui compte au classement, et dans les têtes.', 'Le genre de soirée qui peut lancer, ou plomber, une saison.'],
    article: [
      'Au-delà des chiffres, c’est l’impact sur le jeu qui frappe : l’équipe joue différemment quand il est sur le terrain.',
      'Les scouts interrogés sont unanimes sur un point : la marge de progression existe encore.',
    ],
    evenement: ['Un moment qui restera dans les mémoires de la saison.', 'La ligue tient là l’une de ses belles histoires de l’année.'],
  };
  const l = suite[a.type];
  if (l) p.push(choisir(rng, l));
  return p.length >= 2 ? p : [];
}
