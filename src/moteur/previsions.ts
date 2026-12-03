// Prévisions de début de saison publiées par un grand média : qui sera champion, MVP, rookie de l'année…
// C'est l'avis d'un journaliste avant le premier match : il se base sur les effectifs, le niveau des joueurs
// et leurs stats des saisons passées. Rien ne garantit qu'il ait raison.

import { noteEquipe } from './notes';
import { MEDIAS } from './recompenses';
import { Aleatoire } from './rng';
import { matchsSaison, type Ligue } from './saison';
import type { Conference, Joueur } from './types';

export interface PrevisionEquipe {
  equipeId: string;
  victoires: number;
}

export interface PrevisionJoueur {
  joueurId: string;
  equipeId: string;
  commentaire: string;
}

export interface Previsions {
  saison: number;
  mediaId: string;
  titre: string;
  intro: string;
  champion: string;
  finaliste: string;
  commentaireChampion: string;
  classements: Record<Conference, PrevisionEquipe[]>;
  mvp: PrevisionJoueur[];
  rookie: PrevisionJoueur[];
  dpoy: PrevisionJoueur[];
  surprise: PrevisionJoueur | null;
  deception: string | null;
}

const f1 = (x: number) => x.toFixed(1).replace('.', ',');

function production(j: Joueur): number {
  const r = j.reference;
  return r.pts + r.reb * 0.9 + r.pas * 1.4 + r.int * 2 + r.ctr * 1.6 - r.bp * 1.6;
}

/** Publie (ou republie) les prévisions de la saison en cours. */
export function publierPrevisions(ligue: Ligue): Previsions {
  const rng = new Aleatoire((ligue.saison * 7919 + ligue.graine) >>> 0);
  const media = MEDIAS[(ligue.saison * 3 + 1) % MEDIAS.length];
  // Les agents libres ne comptent pas dans les prévisions.
  const joueurs = Object.values(ligue.joueurs).filter((j) => j.equipeId !== 'FA');
  const parEquipe = (id: string) => joueurs.filter((j) => j.equipeId === id);
  const noms = (id: string) => ligue.equipes.find((e) => e.id === id)!;

  // Projection des bilans : force de l'effectif + l'intuition du journaliste.
  const forces = ligue.equipes.map((e) => ({ e, r: noteEquipe(parEquipe(e.id).map((j) => j.general)) + rng.normale(0, 0.9) }));
  const moyenne = forces.reduce((s, x) => s + x.r, 0) / forces.length;
  const mpe = matchsSaison(ligue);
  const projection = forces.map(({ e, r }) => ({
    equipeId: e.id,
    conference: e.conference,
    victoires: Math.round((Math.max(18, Math.min(65, 41 + (r - moyenne) * 3.6)) * mpe) / 82),
  }));
  const classements = {} as Record<Conference, PrevisionEquipe[]>;
  for (const c of ['Est', 'Ouest'] as Conference[]) {
    classements[c] = projection
      .filter((p) => p.conference === c)
      .sort((a, b) => b.victoires - a.victoires)
      .map(({ equipeId, victoires }) => ({ equipeId, victoires }));
  }
  const pctProjete = (id: string) => (projection.find((p) => p.equipeId === id)?.victoires ?? mpe / 2) / mpe;

  // Finale : le meilleur de chaque conférence (parfois le 2e, le journaliste aime surprendre).
  const choisir = (c: Conference) => classements[c][rng.chance(0.25) ? 1 : 0].equipeId;
  const est = choisir('Est');
  const ouest = choisir('Ouest');
  const forceDe = (id: string) => forces.find((x) => x.e.id === id)!.r;
  const champion = forceDe(est) + rng.normale(0, 1) > forceDe(ouest) + rng.normale(0, 1) ? est : ouest;
  const finaliste = champion === est ? ouest : est;
  const starChampion = parEquipe(champion).sort((a, b) => b.general - a.general)[0];

  // MVP : production des saisons passées × ambitions de l'équipe, avec un brin d'intuition.
  const candidats = joueurs
    .filter((j) => j.reference.min >= 24 && !j.blessure)
    .map((j) => ({ j, s: production(j) * (0.55 + pctProjete(j.equipeId)) * (1 + rng.normale(0, 0.05)) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 5);
  const mvp = candidats.map(({ j }, i) => ({
    joueurId: j.id,
    equipeId: j.equipeId,
    commentaire:
      i === 0
        ? `Mon favori. ${f1(j.reference.pts)} pts, ${f1(j.reference.reb)} rbd et ${f1(j.reference.pas)} pd sur ses derniers matchs, et une équipe taillée pour gagner : difficile de parier contre lui.`
        : i === 1
          ? `Le premier rival. Si les ${noms(j.equipeId).nom} finissent dans le haut du tableau, la course sera serrée.`
          : rng.chance(0.5)
            ? `Il a les chiffres (${f1(j.reference.pts)} pts) : tout dépendra du bilan de son équipe.`
            : `Outsider crédible, à surveiller dès les premières semaines.`,
  }));

  // Rookie de l'année : le jeune le plus prêt (niveau actuel + rôle attendu).
  const rookies = joueurs
    .filter((j) => j.rookie)
    .map((j) => ({ j, s: j.general + j.reference.min * 0.15 + rng.normale(0, 1.2) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map(({ j }, i) => ({
      joueurId: j.id,
      equipeId: j.equipeId,
      commentaire:
        i === 0
          ? `${j.draft ? `Choix n°${j.draft.choix} de la draft, ` : ''}il aura le ballon et des minutes : c'est mon favori.`
          : `${j.draft ? `Drafté en ${j.draft.choix === 1 ? '1re' : `${j.draft.choix}e`} position, ` : ''}il peut créer la surprise.`,
    }));

  // Défenseur de l'année : profil défensif + équipe solide.
  const dpoy = joueurs
    .filter((j) => j.reference.min >= 24)
    .map((j) => {
      const a = j.attributs;
      return { j, s: (a.defExt + a.defInt + a.contre * 1.2 + a.interception + a.rebond * 0.6) / 4.8 + pctProjete(j.equipeId) * 8 + rng.normale(0, 1.2) };
    })
    .sort((a, b) => b.s - a.s)
    .slice(0, 3)
    .map(({ j }, i) => ({
      joueurId: j.id,
      equipeId: j.equipeId,
      commentaire: i === 0 ? `L'ancre défensive la plus dissuasive de la ligue.` : `Un poison pour les attaques adverses.`,
    }));

  // Surprise : un jeune en pleine progression ; déception : une équipe ambitieuse qui risque de décevoir.
  const jeunes = joueurs.filter((j) => j.age <= 23 && !j.rookie && j.reference.min >= 18 && j.potentiel - j.general >= 4);
  const s = jeunes.length ? jeunes[rng.entier(0, Math.min(jeunes.length, 12) - 1)] : null;
  const surprise = s
    ? { joueurId: s.id, equipeId: s.equipeId, commentaire: `À ${s.age} ans, il a tout pour exploser cette saison. Mon pari pour la meilleure progression.` }
    : null;
  const milieu = [...projection].sort((a, b) => b.victoires - a.victoires).slice(6, 14);
  const deception = milieu.length ? milieu[rng.entier(0, milieu.length - 1)].equipeId : null;

  const ch = noms(champion);
  const fin = noms(finaliste);
  const titres = [
    `Mes prévisions ${ligue.saison - 1}-${String(ligue.saison).slice(2)} : les ${ch.nom} au sommet`,
    `Saison ${ligue.saison - 1}-${String(ligue.saison).slice(2)} : pourquoi je vois les ${ch.nom} champions`,
    `Avant le coup d'envoi : mon pronostic complet, des ${ch.nom} au MVP`,
  ];
  const p: Previsions = {
    saison: ligue.saison,
    mediaId: media.id,
    titre: titres[rng.entier(0, titres.length - 1)],
    intro: `La saison commence et, comme chaque année, je me mouille. Finale ${ch.ville} contre ${fin.ville}, un MVP, un rookie, une surprise et une déception : voici mon tableau complet. Rendez-vous en juin pour faire les comptes.`,
    champion,
    finaliste,
    commentaireChampion: `Avec ${starChampion?.nom ?? 'leur leader'} et l'effectif le plus complet, les ${ch.nom} ont tout pour aller au bout. Les ${fin.nom} seront leur dernier obstacle.`,
    classements,
    mvp,
    rookie: rookies,
    dpoy,
    surprise,
    deception,
  };
  ligue.previsions = [...(ligue.previsions ?? []).filter((x) => x.saison !== ligue.saison), p];
  return p;
}
