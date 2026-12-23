import { LIGUE } from './marque';
// Étape 7b : coacher une sélection nationale, en plus de ta franchise. Les sélections te font des offres (head coach
// ou assistant) selon tes résultats récents, puis ta réputation. Head coach, tu choisis les 12 joueurs ; ton sens
// tactique et ta motivation pèsent sur le tournoi. Une médaille rapporte prestige et réputation ; un fiasco peut te
// coûter ta place.

import { publier } from './actualites';
import {
  INFOS_COMPETITION,
  NATIONS_LISTE,
  drapeau,
  forceSelection,
  joueursLocaux,
  nation,
  rangNation,
  type EquipeTournoi,
  type JoueurSelection,
  type Tournoi,
} from './international';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';

export type RoleSelection = 'head' | 'assistant';

export const LIBELLE_ROLE: Record<RoleSelection, string> = { head: 'Sélectionneur (head coach)', assistant: 'Assistant du sélectionneur' };

export interface PosteSelection {
  pays: string;
  role: RoleSelection;
  depuis: number;
}

export interface OffreSelection {
  pays: string;
  role: RoleSelection;
  /** pourquoi ils t'appellent */
  motif: string;
}

export interface LigneSelection {
  annee: number;
  comp: Tournoi['comp'];
  pays: string;
  role: RoleSelection;
  rang: number;
  attendu: number;
}

export interface EtatSelection {
  poste?: PosteSelection;
  /** offres de l'année (une fois par été, et au début de la partie) */
  offres: OffreSelection[];
  annee: number;
  historique: LigneSelection[];
  /** postes perdus ou quittés */
  anciens: { pays: string; role: RoleSelection; de: number; a: number; raison: string }[];
}

export function etatSelection(ligue: Ligue): EtatSelection {
  return (ligue.selectionCoach ??= { offres: [], annee: 0, historique: [], anciens: [] });
}

/** Prestige d'une sélection (20-100) selon sa force. */
export function prestigeNation(code: string): number {
  const tries = [...NATIONS_LISTE].sort((a, b) => b.force - a.force);
  const i = tries.findIndex((n) => n.code === code);
  return Math.round(100 - (i / Math.max(1, tries.length - 1)) * 80);
}

/** Ce que pèse ton profil pour les sélections : réputation, puis résultats récents. */
function attrait(ligue: Ligue): { score: number; motif: string } {
  const c = ligue.coach;
  const h = c.historique.slice(-2);
  let bonus = 0;
  let motif = 'Ta réputation';
  const bonne = (s: (typeof h)[number]) => s.v >= s.d + 12 || ['Champion', 'Finale', 'Finale de conférence'].includes(s.resultat);
  if (h.length === 2 && h.every(bonne)) {
    bonus = 10;
    motif = 'Deux très bonnes saisons d’affilée';
  }
  const derniere = h.at(-1);
  if (derniere && (derniere.resultat === 'Champion' || derniere.v >= 60)) {
    bonus = Math.max(bonus, 14);
    motif = derniere.resultat === 'Champion' ? `Ton titre ${LIGUE}` : 'Ta saison exceptionnelle';
  }
  return { score: c.reputation + bonus, motif };
}

/** Les offres de l'été (ou du début de partie). */
export function genererOffresSelection(ligue: Ligue): OffreSelection[] {
  const e = etatSelection(ligue);
  if (e.annee === ligue.saison) return e.offres;
  e.annee = ligue.saison;
  const rng = new Aleatoire((hacher('selection' + ligue.saison) ^ ligue.graine) >>> 0);
  const { score, motif } = attrait(ligue);
  const actuel = e.poste ? prestigeNation(e.poste.pays) + (e.poste.role === 'head' ? 10 : 0) : 0;
  const pays = ligue.coach.nationalite;
  const offres: OffreSelection[] = [];
  const candidates = NATIONS_LISTE.filter((n) => n.code !== e.poste?.pays && (n.code !== 'US' || pays === 'US')).map((n) => ({ n, p: prestigeNation(n.code) }));
  const melanger = <T>(l: T[]) =>
    l
      .map((x) => ({ x, r: rng.suivant() }))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.x);
  // Head coach : des sélections à ta portée (ton pays te fait davantage confiance).
  const head = melanger(candidates.filter(({ n, p }) => p <= score - 8 + (n.code === pays ? 18 : 0) && p >= score - 40 && p + 10 > actuel));
  for (const { n } of head.slice(0, n0(score))) offres.push({ pays: n.code, role: 'head', motif });
  // Assistant : des sélections plus prestigieuses.
  const assistant = melanger(candidates.filter(({ n, p }) => p > score - 8 && p <= score + 18 && p > actuel && !offres.some((o) => o.pays === n.code)));
  for (const { n } of assistant.slice(0, 2)) offres.push({ pays: n.code, role: 'assistant', motif });
  e.offres = offres;
  if (offres.length && !e.poste)
    publier(ligue, {
      type: 'rumeur',
      titre: `Des sélections nationales s’intéressent à ${ligue.coach.nom}`,
      texte: offres.map((o) => `${drapeau(o.pays)} ${nation(o.pays)?.nom} (${o.role === 'head' ? 'sélectionneur' : 'assistant'})`).join(', ') + '.',
      equipes: [ligue.equipeJoueur],
      joueurs: [],
      importance: 1,
    });
  return offres;
}

const n0 = (score: number) => (score >= 70 ? 3 : score >= 50 ? 2 : 1);

export function accepterSelection(ligue: Ligue, pays: string, role: RoleSelection): string | null {
  const e = etatSelection(ligue);
  const o = e.offres.find((x) => x.pays === pays && x.role === role);
  if (!o) return 'Cette offre n’existe plus.';
  if (e.poste) e.anciens.push({ ...e.poste, de: e.poste.depuis, a: ligue.saison, raison: 'Parti pour une autre sélection' });
  e.poste = { pays, role, depuis: ligue.saison };
  e.offres = [];
  publier(ligue, {
    type: 'evenement',
    titre: `${ligue.coach.nom} devient ${role === 'head' ? 'sélectionneur' : 'assistant du sélectionneur'} : ${drapeau(pays)} ${nation(pays)?.nom}`,
    texte: `Il cumulera ce poste avec la direction des ${ligue.equipes.find((x) => x.id === ligue.equipeJoueur)?.nom}.`,
    equipes: [ligue.equipeJoueur],
    joueurs: [],
    importance: 2,
  });
  return null;
}

/** Refuser une offre (ou toutes) : la fédération se tourne vers quelqu'un d'autre. */
export function refuserSelection(ligue: Ligue, pays?: string, role?: RoleSelection): void {
  const e = etatSelection(ligue);
  e.offres = pays ? e.offres.filter((x) => !(x.pays === pays && x.role === role)) : [];
}

export function quitterSelection(ligue: Ligue): void {
  const e = etatSelection(ligue);
  if (!e.poste) return;
  e.anciens.push({ ...e.poste, de: e.poste.depuis, a: ligue.saison, raison: 'Démission' });
  e.poste = undefined;
}

/** Le tournoi de l'été où tu es sur le banc (s'il y en a un). */
export function monTournoi(ligue: Ligue, tournois: Tournoi[]): Tournoi | null {
  const p = ligue.selectionCoach?.poste;
  if (!p) return null;
  return tournois.find((t) => !t.joue && t.equipes.some((x) => x.pays === p.pays)) ?? null;
}

/** Joueurs que tu peux convoquer (sélectionneur) : les joueurs NBA du pays et les meilleurs locaux. */
export function joueursConvocables(ligue: Ligue, t: Tournoi): JoueurSelection[] {
  const p = ligue.selectionCoach!.poste!;
  const nba: JoueurSelection[] = Object.values(ligue.joueurs)
    .filter((j) => j.pays === p.pays && j.age <= 39)
    .sort((a, b) => b.general - a.general)
    .slice(0, 25)
    .map((j) => {
      const r = j.reference;
      const r36: [number, number] | undefined = r && r.min > 5 ? [(r.reb / r.min) * 36, (r.pas / r.min) * 36] : undefined;
      return { id: j.id, nom: j.nom, poste: j.poste, general: j.general, age: j.age, club: j.equipeId, mj: 0, pts: 0, reb: 0, ast: 0, r36 };
    });
  const locaux = joueursLocaux(nation(p.pays)!, t.annee, ligue.graine, new Set(Object.values(ligue.joueurs).map((j) => j.nom)));
  return [...nba, ...locaux];
}

/** Sélectionneur : tu choisis tes 12 (les joueurs qui avaient décliné restent indisponibles). */
export function convoquerMesJoueurs(ligue: Ligue, t: Tournoi, noms: string[]): string | null {
  const p = ligue.selectionCoach?.poste;
  if (!p || p.role !== 'head') return 'Seul le sélectionneur choisit les joueurs.';
  if (t.joue) return 'Le tournoi est déjà joué.';
  if (noms.length !== 12) return 'Il faut exactement 12 joueurs.';
  const eq = t.equipes.find((x) => x.pays === p.pays);
  if (!eq) return 'Ta sélection n’est pas qualifiée.';
  const dispo = joueursConvocables(ligue, t);
  const choisis = noms.map((n) => dispo.find((d) => d.nom === n)).filter((x): x is JoueurSelection => !!x);
  if (choisis.length !== 12) return 'Joueur introuvable.';
  if (choisis.some((s) => s.id && eq.forfaits.includes(s.id))) return 'Un joueur a décliné la convocation.';
  eq.joueurs = choisis;
  eq.force = forceSelection(
    ligue,
    eq,
    (ligue.international?.tournois ?? []).filter((x) => x.joue),
  );
  return null;
}

/** Effet du coach sur la force de sa sélection (appelé avant le tournoi). */
export function bonusCoachSelection(ligue: Ligue, eq: EquipeTournoi): number {
  const p = ligue.selectionCoach?.poste;
  if (!p || p.pays !== eq.pays) return 0;
  const a = ligue.coach.attributs;
  const b = (a.tactique - 60) * 0.04 + (a.motivation - 60) * 0.02;
  return Math.round((p.role === 'head' ? b : b * 0.3) * 10) / 10;
}

/** Après le tournoi : prestige, réputation, popularité, et parfois la porte. */
export function bilanTournoiCoach(ligue: Ligue, t: Tournoi): void {
  const e = ligue.selectionCoach;
  const p = e?.poste;
  if (!e || !p || !t.equipes.some((x) => x.pays === p.pays)) return;
  const rang = rangNation(t, p.pays);
  const attendu = [...t.equipes].sort((a, b) => b.force - a.force).findIndex((x) => x.pays === p.pays) + 1;
  e.historique.push({ annee: t.annee, comp: t.comp, pays: p.pays, role: p.role, rang, attendu });
  const prestige = INFOS_COMPETITION[t.comp].prestige;
  const poids = p.role === 'head' ? 1 : 0.4;
  const gain = (rang === 1 ? 6 : rang === 2 ? 4 : rang === 3 ? 3 : 0) * prestige + Math.max(-3, Math.min(3, (attendu - rang) * 0.5));
  const c = ligue.coach;
  c.reputation = Math.max(0, Math.min(100, Math.round(c.reputation + gain * poids)));
  if (rang <= 3) c.popularite = Math.min(100, c.popularite + Math.round((rang === 1 ? 4 : 2) * prestige * poids + 1));
  const nom = `${drapeau(p.pays)} ${nation(p.pays)?.nom}`;
  publier(ligue, {
    type: 'evenement',
    titre:
      rang <= 3
        ? `${INFOS_COMPETITION[t.comp].emoji} ${ligue.coach.nom} ${p.role === 'head' ? 'mène' : 'accompagne'} ${nom} vers la médaille ${['', 'd’or', 'd’argent', 'de bronze'][rang]}`
        : `${INFOS_COMPETITION[t.comp].nom} : ${nom} termine ${rang}e avec ${ligue.coach.nom} sur le banc`,
    texte: `Classement attendu d’après l’effectif : ${attendu}e.`,
    equipes: [ligue.equipeJoueur],
    joueurs: [],
    importance: rang <= 3 ? 3 : 2,
  });
  // Un sélectionneur qui fait bien pire que prévu peut être remercié.
  const rng = new Aleatoire((hacher('renvoi-sel' + t.annee + t.comp) ^ ligue.graine) >>> 0);
  if (p.role === 'head' && rang - attendu >= 4 && rng.chance(0.45)) {
    e.anciens.push({ ...p, de: p.depuis, a: ligue.saison, raison: `Renvoyé après la ${INFOS_COMPETITION[t.comp].nom} (${rang}e)` });
    e.poste = undefined;
    c.reputation = Math.max(0, c.reputation - 2);
    publier(ligue, {
      type: 'evenement',
      titre: `${nom} se sépare de ${ligue.coach.nom}`,
      texte: `La fédération n’a pas digéré la ${rang}e place (attendue : ${attendu}e).`,
      equipes: [ligue.equipeJoueur],
      joueurs: [],
      importance: 2,
    });
  }
}
