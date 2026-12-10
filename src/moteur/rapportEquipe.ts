// Rapport d'équipe : profil de ton effectif comparé aux 29 autres équipes (points forts, points faibles),
// meilleurs joueurs par domaine, stats en match et tactiques qui collent à ton groupe.

import { statsEquipes, type StatsEq } from './analyste';
import type { Ligue } from './saison';
import { effectif, joueursDisponibles } from './saison';
import { tactiqueAuto, type Tactique } from './tactiques';
import type { CleAttribut, Joueur } from './types';

export interface Domaine {
  cle: string;
  nom: string;
  attributs: CleAttribut[];
}

export const DOMAINES: Domaine[] = [
  { cle: 'tir3', nom: 'Tir à 3 pts', attributs: ['tir3'] },
  { cle: 'miDistance', nom: 'Mi-distance', attributs: ['miDistance'] },
  { cle: 'finition', nom: 'Finition au cercle', attributs: ['finition'] },
  { cle: 'lancerFranc', nom: 'Lancers francs', attributs: ['lancerFranc'] },
  { cle: 'passe', nom: 'Passe', attributs: ['passe'] },
  { cle: 'dribble', nom: 'Dribble et création', attributs: ['dribble'] },
  { cle: 'defExt', nom: 'Défense extérieure', attributs: ['defExt'] },
  {
    cle: 'cercle',
    nom: 'Protection du cercle',
    attributs: ['defInt', 'contre'],
  },
  { cle: 'interception', nom: 'Interceptions', attributs: ['interception'] },
  { cle: 'rebond', nom: 'Rebond', attributs: ['rebond'] },
  {
    cle: 'athletisme',
    nom: 'Vitesse et détente',
    attributs: ['vitesse', 'detente'],
  },
  { cle: 'force', nom: 'Force', attributs: ['force'] },
  { cle: 'endurance', nom: 'Endurance', attributs: ['endurance'] },
  { cle: 'qi', nom: 'QI basket', attributs: ['qi'] },
  {
    cle: 'mental',
    nom: 'Sang-froid et régularité',
    attributs: ['sangFroid', 'regularite'],
  },
];

export interface LigneDomaine {
  domaine: Domaine;
  valeur: number;
  rang: number;
  meilleurs: { id: string; valeur: number }[];
}

export interface RapportEquipe {
  domaines: LigneDomaine[];
  forces: LigneDomaine[];
  faiblesses: LigneDomaine[];
  banc: { valeur: number; rang: number };
  nbEquipes: number;
  stats: { libelle: string; valeur: string; rang: number }[];
  conseils: string[];
  tactiqueStaff: Tactique;
}

const moy = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
const scoreJoueur = (j: Joueur, d: Domaine) => moy(d.attributs.map((c) => j.attributs[c]));

/** Rotation : les 9 meilleurs joueurs valides (les 5 premiers comptent plus). */
function rotation(ligue: Ligue, id: string): Joueur[] {
  return effectif(ligue, id)
    .filter((j) => !j.gLeague && !j.blessure)
    .sort((a, b) => b.general - a.general)
    .slice(0, 9);
}

function profil(rot: Joueur[], d: Domaine): number {
  let s = 0;
  let p = 0;
  rot.forEach((j, i) => {
    const w = i < 5 ? 1 : 0.55;
    s += scoreJoueur(j, d) * w;
    p += w;
  });
  return p ? s / p : 0;
}

export function rapportEquipe(ligue: Ligue, id: string): RapportEquipe {
  const equipes = ligue.equipes.map((e) => e.id);
  const rots = Object.fromEntries(equipes.map((e) => [e, rotation(ligue, e)]));
  const rangDe = (valeurs: Record<string, number>, desc = true) => {
    const tri = [...equipes].sort((a, b) => (desc ? valeurs[b] - valeurs[a] : valeurs[a] - valeurs[b]));
    return tri.indexOf(id) + 1;
  };
  const tous = effectif(ligue, id).filter((j) => !j.gLeague);
  const domaines: LigneDomaine[] = DOMAINES.map((d) => {
    const valeurs = Object.fromEntries(equipes.map((e) => [e, profil(rots[e], d)]));
    return {
      domaine: d,
      valeur: Math.round(valeurs[id]),
      rang: rangDe(valeurs),
      meilleurs: [...tous]
        .sort((a, b) => scoreJoueur(b, d) - scoreJoueur(a, d))
        .slice(0, 3)
        .map((j) => ({ id: j.id, valeur: Math.round(scoreJoueur(j, d)) })),
    };
  });
  const n = equipes.length;
  const quart = Math.ceil(n * 0.27);
  let forces = domaines.filter((l) => l.rang <= quart).sort((a, b) => a.rang - b.rang);
  let faiblesses = domaines.filter((l) => l.rang > n - quart).sort((a, b) => b.rang - a.rang);
  // Une équipe sans extrêmes : ses 3 meilleurs et ses 3 moins bons domaines.
  if (!forces.length) forces = [...domaines].sort((a, b) => a.rang - b.rang).slice(0, 3);
  if (!faiblesses.length) faiblesses = [...domaines].sort((a, b) => b.rang - a.rang).slice(0, 3);
  forces = forces.slice(0, 5);
  faiblesses = faiblesses.slice(0, 5);

  const bancs = Object.fromEntries(equipes.map((e) => [e, moy(rots[e].slice(5, 9).map((j) => j.general))]));
  const banc = { valeur: Math.round(bancs[id]), rang: rangDe(bancs) };

  // Stats en match (saison régulière), dès quelques matchs joués.
  const st = statsEquipes(ligue);
  const moi = st[id];
  const liste = Object.entries(st).filter(([, x]) => x.mj > 0);
  const rangStat = (cle: keyof StatsEq, desc = true) => {
    const tri = [...liste].sort(([, a], [, b]) => (desc ? b[cle] - a[cle] : a[cle] - b[cle]));
    return tri.findIndex(([e]) => e === id) + 1;
  };
  const f1 = (x: number) => x.toFixed(1).replace('.', ',');
  const pc = (x: number) => `${(x * 100).toFixed(1).replace('.', ',')} %`;
  const stats =
    moi && moi.mj >= 3
      ? [
          {
            libelle: 'Points marqués',
            valeur: f1(moi.pts),
            rang: rangStat('pts'),
          },
          {
            libelle: 'Points encaissés',
            valeur: f1(moi.contre),
            rang: rangStat('contre', false),
          },
          {
            libelle: 'Adresse aux tirs',
            valeur: pc(moi.fgPct),
            rang: rangStat('fgPct'),
          },
          {
            libelle: 'Adresse à 3 pts',
            valeur: pc(moi.tpPct),
            rang: rangStat('tpPct'),
          },
          {
            libelle: 'Tirs à 3 pts tentés',
            valeur: f1(moi.tpa),
            rang: rangStat('tpa'),
          },
          { libelle: 'Rebonds', valeur: f1(moi.reb), rang: rangStat('reb') },
          {
            libelle: 'Passes décisives',
            valeur: f1(moi.ast),
            rang: rangStat('ast'),
          },
          {
            libelle: 'Balles perdues',
            valeur: f1(moi.tov),
            rang: rangStat('tov', false),
          },
        ]
      : [];

  // Conseils tactiques d'après le profil.
  const r = (cle: string) => domaines.find((l) => l.domaine.cle === cle)!.rang;
  const haut = (cle: string) => r(cle) <= 10;
  const bas = (cle: string) => r(cle) > n - 10;
  const rot = rots[id];
  const conseils: string[] = [];
  if (haut('tir3')) conseils.push('Tes shooteurs sont parmi les meilleurs : volume à 3 pts « Élevé ».');
  else if (bas('tir3')) conseils.push('Ton adresse à 3 pts est faible : volume à 3 pts « Faible », attaque le cercle et la mi-distance.');
  if (haut('passe') && haut('qi')) conseils.push('Bons passeurs et bon QI : la « Motion offense » fera circuler le ballon.');
  const meneur = rot.filter((j) => j.poste === 'PG' || j.poste === 'SG').sort((a, b) => b.attributs.passe - a.attributs.passe)[0];
  const grand = rot.filter((j) => j.poste === 'C' || j.poste === 'PF').sort((a, b) => b.attributs.finition - a.attributs.finition)[0];
  if (meneur && grand && meneur.attributs.passe >= 72 && grand.attributs.finition >= 72)
    conseils.push(`${meneur.nom} et ${grand.nom} forment un bon duo de « Pick & roll ».`);
  const star = rot[0];
  if (star && star.general >= 84 && star.attributs.dribble >= 75) conseils.push(`${star.nom} peut créer seul : l'« Isolation » lui donne le ballon.`);
  if (haut('finition') && haut('force') && !haut('tir3')) conseils.push('Intérieurs puissants et bons finisseurs : le « Jeu intérieur » est une option.');
  const bancFaible = banc.rang > n - 10;
  if (bancFaible || bas('endurance'))
    conseils.push(
      `${bancFaible ? 'Banc peu profond' : 'Peu d’endurance'} : un rythme « Lent » limite la fatigue (et moins de possessions = plus de hasard face aux gros).`,
    );
  else if (haut('athletisme')) conseils.push('Équipe rapide et athlétique : le rythme « Rapide » (transition) te va bien.');
  if (haut('cercle')) conseils.push('Tu protèges bien le cercle : la « Zone 2-3 » marche contre les équipes qui shootent mal.');
  if (haut('defExt') && haut('athletisme')) conseils.push('Défenseurs extérieurs mobiles : le « Switch » casse le pick & roll adverse.');
  if (haut('interception') && !bas('endurance') && banc.rang <= n / 2)
    conseils.push('Mains rapides et un banc profond : la « Press tout terrain » peut provoquer des pertes de balle.');
  if (bas('rebond')) conseils.push('Point faible au rebond : évite le rythme rapide et protège la raquette (zone 2-3 si l’adversaire shoote mal).');
  if (bas('defExt')) conseils.push('Défense extérieure fragile : la « Zone 3-2 » gêne les shooteurs adverses.');
  if (!conseils.length) conseils.push('Effectif équilibré : une tactique équilibrée et la défense individuelle sont un bon point de départ.');

  return {
    domaines,
    forces,
    faiblesses,
    banc,
    nbEquipes: n,
    stats,
    conseils,
    tactiqueStaff: tactiqueAuto(rot),
  };
}

export interface TactiqueProbable {
  tactique: Tactique;
  /** leur style de jeu, en clair */
  style: string[];
  /** ce qu'ils risquent d'ajuster contre toi */
  contreToi: string[];
}

/**
 * Tactique habituelle d'une équipe de l'IA (celle que le moteur lui donne d'après son effectif) et les
 * ajustements qu'elle fait souvent contre ton équipe (mêmes règles que le moteur de match).
 */
export function tactiqueProbable(ligue: Ligue, advId: string): TactiqueProbable {
  const leurs = joueursDisponibles(ligue, advId);
  const t = ligue.tactiques?.[advId] ?? tactiqueAuto(leurs);
  const tries = [...leurs].sort((a, b) => b.general - a.general).slice(0, 8);
  const star = tries[0];
  const meneur = tries.filter((j) => j.poste === 'PG' || j.poste === 'SG').sort((a, b) => b.attributs.passe - a.attributs.passe)[0];
  const grand = tries.filter((j) => j.poste === 'C' || j.poste === 'PF').sort((a, b) => b.attributs.finition - a.attributs.finition)[0];
  const style: string[] = [];
  style.push(
    t.rythme === 'rapide'
      ? 'Ils jouent vite : beaucoup de transition et de paniers faciles en contre-attaque.'
      : t.rythme === 'lent'
        ? 'Ils ralentissent le jeu : attaques placées, peu de possessions.'
        : 'Rythme classique, ni très rapide ni très lent.',
  );
  style.push(
    t.attaque === 'isolation' && star
      ? `Le ballon va à ${star.nom} en isolation : c’est lui qui crée.`
      : t.attaque === 'pickandroll' && meneur && grand
        ? `Beaucoup de pick & roll entre ${meneur.nom} et ${grand.nom}.`
        : t.attaque === 'motion'
          ? 'Le ballon circule (motion offense) : les tirs sont bien répartis, difficile de cibler un joueur.'
          : t.attaque === 'interieur' && grand
            ? `Ils attaquent la raquette et cherchent ${grand.nom} près du cercle.`
            : 'Attaque équilibrée, sans système dominant.',
  );
  if (t.volume3 === 'eleve') style.push('Gros volume de tirs à 3 pts : il faut sortir sur les shooteurs.');
  else if (t.volume3 === 'faible') style.push('Peu de tirs à 3 pts : ils préfèrent la mi-distance et la raquette.');
  // Contres tactiques (mêmes seuils que l'IA en match).
  const miens = [...joueursDisponibles(ligue, ligue.equipeJoueur)].sort((a, b) => b.general - a.general).slice(0, 8);
  const tir3 = moy(miens.map((j) => j.attributs.tir3));
  const maStar = miens[0];
  const contreToi: string[] = [];
  if (tir3 < 66) contreToi.push(`Ton adresse à 3 pts est faible : attends-toi souvent à une zone 2-3.`);
  if (maStar && maStar.general >= 92) contreToi.push(`Prise à deux possible sur ${maStar.nom} : tes shooteurs auront des tirs ouverts.`);
  if (!contreToi.length) contreToi.push('Défense individuelle attendue, parfois un switch sur tous les écrans.');
  return { tactique: t, style, contreToi };
}
