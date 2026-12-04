// Training camp de l'été : à domicile, ou en tournée sur un autre continent face à 3 ou 4 clubs locaux.
// La tournée rapproche le groupe, fait connaître la franchise (popularité) et ravit les joueurs
// qui rentrent jouer chez eux, mais le voyage fatigue. Tu peux inviter jusqu'à 3 agents libres
// pour les tester : leur vrai potentiel se révèle et tu peux les signer au minimum.

import clubsJson from '../data/clubs_internationaux.json';
import { publier } from './actualites';
import { seuilsCap } from './contrats';
import { budgetPour, signerMinimum } from './freeagency';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export type Lieu = 'domicile' | 'europe' | 'asie' | 'oceanie' | 'ameriqueSud' | 'afrique';
export type Continent = Exclude<Lieu, 'domicile'>;

export interface ClubInternational {
  id: string;
  nom: string;
  pays: string;
  /** niveau comparable à la moyenne des 10 meilleurs joueurs d'une équipe NBA (≈ 74-78) */
  niveau: number;
}

export const CLUBS = clubsJson as Record<Continent, ClubInternational[]>;

export const INFOS_LIEU: Record<Lieu, { nom: string; emoji: string; pays: string[]; voyage: number }> = {
  domicile: { nom: 'À domicile', emoji: '🏠', pays: [], voyage: 0 },
  europe: {
    nom: 'Europe',
    emoji: '🇪🇺',
    pays: ['FR', 'ES', 'DE', 'RS', 'GB', 'CH', 'BA', 'BE', 'RU', 'NL', 'IT', 'UA', 'TR', 'SI', 'SE', 'PT', 'LV', 'LT', 'HR', 'GR', 'GE', 'FI', 'EE', 'CZ', 'AT', 'IL', 'ME', 'PL', 'DK', 'GR'],
    voyage: 1,
  },
  asie: { nom: 'Asie', emoji: '🌏', pays: ['JP', 'CN', 'KR', 'PH', 'TW', 'AE', 'IN'], voyage: 1.5 },
  oceanie: { nom: 'Océanie', emoji: '🦘', pays: ['AU', 'NZ'], voyage: 1.5 },
  ameriqueSud: { nom: 'Amérique latine', emoji: '🌎', pays: ['BR', 'AR', 'DO', 'PR', 'MX', 'NI', 'VE', 'JM', 'BS', 'CO'], voyage: 0.5 },
  afrique: { nom: 'Afrique', emoji: '🌍', pays: ['NG', 'SN', 'SS', 'CM', 'CD', 'ZA', 'GN', 'AO', 'EG', 'TN', 'MA', 'RW', 'ML'], voyage: 1 },
};

export interface MatchCamp {
  club: string;
  nom: string;
  pour: number;
  contre: number;
}

export interface TrainingCamp {
  saison: number;
  lieu: Lieu;
  matchs: MatchCamp[];
  invites: { joueurId: string; nom: string; impression: string }[];
  bilan: string[];
  /** stats cumulées de chaque joueur sur les matchs du camp (ou les scrimmages à domicile) */
  stats?: StatsCamp[];
}

export interface StatsCamp {
  joueurId: string;
  nom: string;
  mj: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
}

/**
 * Feuilles de stats des matchs du camp : en préparation, les minutes sont réparties largement (les stars
 * jouent ~25 min) ; points, rebonds, passes, interceptions et contres selon les attributs, avec de l'aléa.
 */
function statsDuCamp(joueurs: Joueur[], scores: number[], rng: Aleatoire): StatsCamp[] {
  const tot: Record<string, StatsCamp> = {};
  const rotation = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 15);
  for (const pts of scores) {
    const poids = rotation.map((j) => Math.max(0.35, 1 + (j.general - 65) / 25) * (0.8 + rng.suivant() * 0.4));
    const somme = poids.reduce((s, x) => s + x, 0);
    const mins = poids.map((w) => Math.max(6, Math.min(27, (240 * w) / somme)));
    const repartir = (total: number, cle: (j: Joueur) => number) => {
      const p = rotation.map((j, i) => mins[i] * Math.pow(Math.max(20, cle(j)), 2) * (0.6 + rng.suivant() * 0.8));
      const s = p.reduce((a, x) => a + x, 0);
      return p.map((x) => Math.round((total * x) / s));
    };
    const a = (j: Joueur) => j.attributs;
    const points = repartir(pts, (j) => (a(j).tir3 + a(j).miDistance + a(j).finition) / 3);
    const reb = repartir(40 + rng.entier(-5, 6), (j) => a(j).rebond);
    const ast = repartir(22 + rng.entier(-4, 5), (j) => a(j).passe);
    const stl = repartir(7 + rng.entier(-2, 3), (j) => a(j).interception);
    const blk = repartir(4 + rng.entier(-2, 3), (j) => a(j).contre);
    rotation.forEach((j, i) => {
      const t = (tot[j.id] ??= { joueurId: j.id, nom: j.nom, mj: 0, min: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0 });
      t.mj++;
      t.min += Math.round(mins[i]);
      t.pts += points[i];
      t.reb += reb[i];
      t.ast += ast[i];
      t.stl += stl[i];
      t.blk += blk[i];
    });
  }
  return Object.values(tot).sort((x, y) => y.pts - x.pts);
}

/** Agents libres qu'on peut inviter au camp (joueurs modestes qui cherchent un contrat). */
export function invitables(ligue: Ligue): Joueur[] {
  return Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === 'FA' && j.general <= 74)
    .sort((a, b) => b.general - a.general || a.age - b.age)
    .slice(0, 40);
}

export function campPossible(ligue: Ligue): string | null {
  const avantCoupEnvoi = ligue.phase === 'saison' && ligue.preparation?.saison === ligue.saison;
  if (ligue.phase !== 'intersaison' && !avantCoupEnvoi) return 'Le training camp a lieu à la fin de l’été, juste avant la saison.';
  if ((ligue.camps ?? []).some((c) => c.saison === ligue.saison)) return 'Le training camp de cette saison a déjà eu lieu.';
  return null;
}

function niveauEquipe(joueurs: Joueur[]): number {
  const top = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 10);
  return top.reduce((s, j) => s + j.general, 0) / Math.max(1, top.length);
}

function borne(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x));
}

/** Organise le camp : joue les matchs, applique les effets et publie les news. */
export function organiserCamp(ligue: Ligue, lieu: Lieu, clubs: string[], invites: string[]): { ok: boolean; erreur?: string; camp?: TrainingCamp } {
  const refus = campPossible(ligue);
  if (refus) return { ok: false, erreur: refus };
  const adversaires = lieu === 'domicile' ? [] : clubs.map((id) => CLUBS[lieu].find((c) => c.id === id)).filter((c): c is ClubInternational => !!c);
  if (lieu !== 'domicile' && (adversaires.length < 3 || adversaires.length > 4)) return { ok: false, erreur: 'Choisis 3 ou 4 clubs à affronter.' };
  if (invites.length > 3) return { ok: false, erreur: 'Trois invités au maximum.' };
  const libres = new Set(invitables(ligue).map((j) => j.id));
  if (invites.some((id) => !libres.has(id))) return { ok: false, erreur: 'Un des invités n’est plus disponible.' };

  const moi = ligue.equipeJoueur;
  const rng = new Aleatoire(hacher(`camp-${ligue.id}-${ligue.saison}-${lieu}`));
  const groupe = Object.values(ligue.joueurs).filter((j) => j.equipeId === moi);
  const nomEquipe = ligue.equipes.find((e) => e.id === moi)?.nom ?? moi;
  const info = INFOS_LIEU[lieu];
  const moral = (j: Joueur, d: number) => (j.moral = borne(j.moral + d, 20, 95));
  const bilan: string[] = [];

  // Matchs : en préparation, les titulaires jouent peu, d'où un écart réduit et beaucoup d'aléa.
  const niveau = niveauEquipe(groupe);
  const matchs: MatchCamp[] = adversaires.map((c) => {
    const ecart = (niveau - c.niveau) * 1.6;
    const pour = Math.round(98 + ecart / 2 + rng.normale(0, 7));
    let contre = Math.round(98 - ecart / 2 + rng.normale(0, 7));
    if (contre === pour) contre += rng.chance(0.5) ? 1 : -1;
    return { club: c.id, nom: c.nom, pour, contre };
  });
  const victoires = matchs.filter((m) => m.pour > m.contre).length;
  for (const m of matchs) {
    const club = adversaires.find((c) => c.id === m.club)!;
    if (m.pour < m.contre && club.niveau <= 64) {
      ligue.coach.popularite = borne(ligue.coach.popularite - 1, 0, 100);
      bilan.push(`Défaite gênante contre ${m.nom} : les médias s’en amusent (popularité −1).`);
    }
  }
  groupe.forEach((j) => moral(j, victoires - (matchs.length - victoires) * 0.5));

  // Cohésion du groupe.
  if (lieu === 'domicile') {
    groupe.forEach((j) => {
      moral(j, 3);
      j.frustration = Math.max(0, (j.frustration ?? 0) - 5);
    });
    bilan.push('Camp à domicile : préparation sereine, pas de voyage (moral +3).');
  } else {
    groupe.forEach((j) => {
      moral(j, 2);
      j.frustration = Math.max(0, (j.frustration ?? 0) - 8);
      j.forme = borne(j.forme - info.voyage, -10, 10);
    });
    ligue.coach.popularite = borne(ligue.coach.popularite + 2, 0, 100);
    if (ligue.proprio) ligue.proprio.confiance = borne(ligue.proprio.confiance + 1, 0, 100);
    bilan.push(`Tournée en ${info.nom} : le groupe se soude (moral +2), la franchise gagne des fans (popularité +2, proprio +1).`);
    if (info.voyage >= 1) bilan.push(`Le voyage pèse sur les organismes : forme −${String(info.voyage).replace('.', ',')} au début de la saison.`);
    const auPays = groupe.filter((j) => j.pays && info.pays.includes(j.pays));
    for (const j of auPays) moral(j, 6);
    if (auPays.length) bilan.push(`${auPays.map((j) => j.nom).join(', ')} ${auPays.length > 1 ? 'jouent' : 'joue'} à la maison : accueil triomphal (moral +6).`);
  }
  bilan.unshift(matchs.length ? `Bilan des matchs : ${victoires} victoire${victoires > 1 ? 's' : ''}, ${matchs.length - victoires} défaite${matchs.length - victoires > 1 ? 's' : ''}.` : 'Pas de match amical : scrimmages entre joueurs.');

  // Invités : on découvre leur vrai niveau.
  const essais = invites.map((id) => {
    const j = ligue.joueurs[id];
    const marge = j.potentiel - j.general;
    const impression =
      marge >= 8
        ? 'Énorme marge de progression : le staff est emballé.'
        : marge >= 4
          ? 'Intéressant : il peut encore progresser.'
          : j.general >= 70
            ? 'Solide et prêt à dépanner tout de suite.'
            : 'Limité : il aura du mal à trouver sa place.';
    return { joueurId: id, nom: j.nom, impression };
  });

  // Les invités jouent aussi : c'est là qu'on les juge.
  const effectifCamp = [...groupe, ...invites.map((id) => ligue.joueurs[id]).filter(Boolean)];
  const stats = statsDuCamp(effectifCamp, matchs.length ? matchs.map((m) => m.pour) : [100, 96, 104], rng);
  const camp: TrainingCamp = { saison: ligue.saison, lieu, matchs, invites: essais, bilan, stats };
  (ligue.camps ??= []).push(camp);
  if (ligue.camps.length > 10) ligue.camps.shift();
  ligue.campReveles = [...new Set([...(ligue.campReveles ?? []), ...invites])];

  const meilleur = [...matchs].sort((a, b) => b.pour - b.contre - (a.pour - a.contre))[0];
  publier(ligue, {
    type: 'evenement',
    jour: 0,
    titre: lieu === 'domicile' ? `Les ${nomEquipe} préparent la saison à domicile` : `Les ${nomEquipe} en tournée en ${info.nom}`,
    texte:
      lieu === 'domicile'
        ? 'Un camp d’entraînement à huis clos pour peaufiner les automatismes.'
        : `${matchs.map((m) => `${m.pour > m.contre ? 'victoire' : 'défaite'} ${m.pour}-${m.contre} contre ${m.nom}`).join(', ')}.${meilleur && meilleur.pour > meilleur.contre ? ` Les fans locaux ont adoré.` : ''}`,
    equipes: [moi],
    joueurs: [],
    importance: lieu === 'domicile' ? 1 : 2,
  });
  return { ok: true, camp };
}

/** Salaire auquel un invité accepte de signer : 90 % de sa demande (reconnaissant d'avoir été invité), au moins le minimum. */
export function salaireInvite(ligue: Ligue, joueurId: string): number {
  const min = seuilsCap(ligue.saison).minimum;
  const demande = ligue.freeAgency?.demandes[joueurId]?.salaire ?? min;
  return Math.max(min, Math.round((demande * 0.9) / 1e4) * 1e4);
}

/** Signe un invité du camp pour 1 an. */
export function signerInvite(ligue: Ligue, joueurId: string): string | null {
  if (!(ligue.campReveles ?? []).includes(joueurId)) return 'Ce joueur n’a pas été invité au camp.';
  const j = ligue.joueurs[joueurId];
  const salaire = salaireInvite(ligue, joueurId);
  if (j && salaire > seuilsCap(ligue.saison).minimum && salaire > budgetPour(ligue, ligue.equipeJoueur, j).max + 1)
    return `Trop cher pour ta masse salariale (il demande ${(salaire / 1e6).toFixed(1).replace('.', ',')} M$).`;
  return signerMinimum(ligue, joueurId, salaire);
}

/** Le potentiel d'un joueur est-il connu exactement (testé au camp) ? */
export function potentielRevele(ligue: Ligue, joueurId: string): boolean {
  return (ligue.campReveles ?? []).includes(joueurId);
}
