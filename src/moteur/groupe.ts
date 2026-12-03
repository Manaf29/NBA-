// La vie du groupe : réunion de début de saison (objectif annoncé, règles, capitaine)
// et causeries d'avant-match. L'effet d'une causerie dépend du ton ET du contexte :
// enjeu du match, favori ou outsider, série en cours, moral du groupe, répétition.

import { serieEnCours } from './actualites';
import { attributCoach } from './coach';
import { etatPresse, rangEquipe } from './presse';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export type TonCauserie = 'motivant' | 'exigeant' | 'calme' | 'detendu';
export type ObjectifGroupe = 'titre' | 'playoffs' | 'playin' | 'progresser';
export type Regles = 'stricte' | 'equilibree' | 'souple';

export const LIBELLE_CAUSERIE: Record<TonCauserie, { nom: string; phrase: string }> = {
  motivant: { nom: 'Motivant', phrase: '« Ce soir, on écrit notre histoire. Tout le monde au combat ! »' },
  exigeant: { nom: 'Exigeant', phrase: '« J’attends beaucoup plus de vous. Pas d’excuses ce soir. »' },
  calme: { nom: 'Calme', phrase: '« On reste concentrés sur le plan de jeu. Une possession à la fois. »' },
  detendu: { nom: 'Détendu', phrase: '« Prenez du plaisir, jouez libérés. »' },
};

export const LIBELLE_OBJECTIF_GROUPE: Record<ObjectifGroupe, string> = {
  titre: 'Jouer le titre',
  playoffs: 'Aller en playoffs',
  playin: 'Accrocher le play-in',
  progresser: 'Progresser et développer les jeunes',
};

export const LIBELLE_REGLES: Record<Regles, { nom: string; effet: string }> = {
  stricte: { nom: 'Discipline stricte', effet: 'Moral −2 (−4 pour les vétérans), mais les joueurs acceptent mieux tes choix : frustration ×0,8.' },
  equilibree: { nom: 'Règles équilibrées', effet: 'Aucun effet particulier.' },
  souple: { nom: 'Règles souples', effet: 'Moral +3, mais les joueurs se sentent plus légitimes à réclamer : frustration ×1,2.' },
};

const ORDRE: ObjectifGroupe[] = ['progresser', 'playin', 'playoffs', 'titre'];

export interface EtatGroupe {
  /** saison de la dernière réunion de rentrée */
  reunion?: number;
  objectif?: ObjectifGroupe;
  regles: Regles;
  capitaine?: string;
  /** causerie choisie pour le prochain match */
  causerie?: { matchId: string; ton: TonCauserie };
  historique: { saison: number; jour: number; ton: TonCauserie; texte: string }[];
}

export function etatGroupe(ligue: Ligue): EtatGroupe {
  return (ligue.groupe ??= { regles: 'equilibree', historique: [] });
}

function borne(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x));
}

function mesJoueurs(ligue: Ligue): Joueur[] {
  return Object.values(ligue.joueurs).filter((j) => j.equipeId === ligue.equipeJoueur && !j.gLeague);
}

// ---------------------------------------------------------------------------
// Réunion de début de saison

/** Objectif réaliste d'après le rang prévu (ou réel) de l'équipe. */
export function objectifRealiste(ligue: Ligue): ObjectifGroupe {
  const n = ligue.equipes.length;
  const r = rangEquipe(ligue, ligue.equipeJoueur);
  if (r <= Math.round(n * 0.14)) return 'titre';
  if (r <= Math.round(n * 0.4)) return 'playoffs';
  if (r <= Math.round(n * 0.65)) return 'playin';
  return 'progresser';
}

export function reunionPossible(ligue: Ligue): boolean {
  if (etatGroupe(ligue).reunion === ligue.saison) return false;
  return ligue.phase === 'intersaison' || (ligue.phase === 'saison' && ligue.jour <= 14);
}

/** Leadership d'un joueur (0-100) : âge, expérience et niveau. */
export function leadership(j: Joueur): number {
  const exp = j.experience ?? Math.max(0, j.age - 21);
  return Math.round(borne((Math.min(j.age, 34) - 19) * 3 + (j.general - 65) * 1.5 + exp * 1.5, 0, 100));
}

export interface ChoixReunion {
  objectif: ObjectifGroupe;
  regles: Regles;
  capitaine: string;
}

/** Tient la réunion de rentrée. Renvoie les réactions du groupe. */
export function tenirReunion(ligue: Ligue, c: ChoixReunion): { ok: boolean; reactions: string[] } {
  if (!reunionPossible(ligue)) return { ok: false, reactions: ['La réunion de rentrée a déjà eu lieu (ou la saison est trop avancée).'] };
  const cap = ligue.joueurs[c.capitaine];
  if (!cap || cap.equipeId !== ligue.equipeJoueur) return { ok: false, reactions: ['Choisis un capitaine dans ton effectif.'] };
  const g = etatGroupe(ligue);
  const groupe = mesJoueurs(ligue);
  const moral = (j: Joueur, d: number) => (j.moral = borne(j.moral + d, 20, 95));
  const reactions: string[] = [];
  // Objectif annoncé.
  const ecart = ORDRE.indexOf(c.objectif) - ORDRE.indexOf(objectifRealiste(ligue));
  if (ecart === 0) {
    groupe.forEach((j) => moral(j, 3));
    reactions.push('Objectif réaliste : le groupe y croit (moral +3).');
  } else if (ecart === 1) {
    groupe.forEach((j) => moral(j, 2));
    reactions.push('Objectif ambitieux : le groupe est piqué au vif (moral +2).');
  } else if (ecart >= 2) {
    groupe.forEach((j) => moral(j, -1));
    reactions.push('Objectif irréaliste : les joueurs n’y croient pas (moral −1).');
  } else {
    groupe.forEach((j) => moral(j, -1));
    const stars = groupe.filter((j) => j.general >= 80);
    stars.forEach((j) => moral(j, -3));
    reactions.push(`Objectif trop modeste : le groupe est déçu (moral −1${stars.length ? ', −4 pour les cadres' : ''}).`);
  }
  // Règles.
  if (c.regles === 'stricte') {
    groupe.forEach((j) => moral(j, j.age >= 30 ? -4 : -2));
    reactions.push('Discipline stricte : les vétérans grincent des dents, mais tes choix seront mieux acceptés.');
  } else if (c.regles === 'souple') {
    groupe.forEach((j) => moral(j, 3));
    reactions.push('Règles souples : bonne ambiance (moral +3), mais attention aux réclamations.');
  }
  // Capitaine.
  const l = leadership(cap);
  moral(cap, 6);
  reactions.push(`${cap.nom} est nommé capitaine (leadership ${l}/100).`);
  const meilleur = [...groupe].sort((a, b) => b.general - a.general)[0];
  if (meilleur && meilleur.id !== cap.id && meilleur.general >= 84) {
    moral(meilleur, -3);
    reactions.push(`${meilleur.nom}, la star de l’équipe, aurait aimé le brassard (moral −3).`);
  }
  if (l < 40) {
    groupe.filter((j) => j.age >= 29 && j.id !== cap.id).forEach((j) => moral(j, -2));
    reactions.push('Les vétérans doutent de ce choix : un capitaine sans expérience (moral −2 pour eux).');
  }
  // Présenter clairement les rôles apaise le vestiaire.
  groupe.forEach((j) => (j.frustration = Math.max(0, (j.frustration ?? 0) - 10)));
  reactions.push('Les rôles ont été présentés à chacun : la frustration baisse.');
  g.reunion = ligue.saison;
  g.objectif = c.objectif;
  g.regles = c.regles;
  g.capitaine = cap.id;
  return { ok: true, reactions };
}

/** Multiplicateur de frustration selon les règles du groupe. */
export function multFrustration(ligue: Ligue): number {
  const r = ligue.groupe?.regles ?? 'equilibree';
  return r === 'stricte' ? 0.8 : r === 'souple' ? 1.2 : 1;
}

/** Bonus de récupération du moral apporté par le capitaine (−3 à +3), s'il est là. */
export function bonusCapitaine(ligue: Ligue, equipeId: string): number {
  if (equipeId !== ligue.equipeJoueur) return 0;
  const id = ligue.groupe?.capitaine;
  const c = id ? ligue.joueurs[id] : undefined;
  if (!c || c.equipeId !== equipeId || c.blessure) return 0;
  return (leadership(c) - 50) / 16;
}

// ---------------------------------------------------------------------------
// Causeries

export interface ContexteCauserie {
  matchId: string;
  adversaire: string;
  /** 1 : match ordinaire, 1.5 : gros match, 2 : play-in ou playoffs */
  enjeu: number;
  /** écart de niveau (moyenne des 8 meilleurs) : > 0 favori */
  ecartNiveau: number;
  serie: number;
  moralMoyen: number;
  /** causeries du même ton parmi les 4 dernières */
  repetitions: Record<TonCauserie, number>;
  indices: string[];
}

function niveau8(ligue: Ligue, equipe: string): number {
  const top = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === equipe && !j.gLeague && !j.blessure)
    .sort((a, b) => b.general - a.general)
    .slice(0, 8);
  return top.reduce((s, j) => s + j.general, 0) / Math.max(1, top.length);
}

/** Contexte de mon match du jour (ou null si je ne joue pas aujourd'hui). */
export function contexteCauserie(ligue: Ligue): ContexteCauserie | null {
  const moi = ligue.equipeJoueur;
  const m = ligue.calendrier.find((x) => x.jour === ligue.jour && (x.domicile === moi || x.exterieur === moi) && !ligue.resultats[x.id]);
  if (!m) return null;
  const adv = m.domicile === moi ? m.exterieur : m.domicile;
  const enjeu = m.phase !== 'saison' ? 2 : etatPresse(ligue).grosMatchs.includes(m.id) ? 1.5 : 1;
  const ecartNiveau = Math.round((niveau8(ligue, moi) - niveau8(ligue, adv)) * 10) / 10;
  const serie = m.phase === 'saison' ? serieEnCours(ligue, moi) : 0;
  const joueurs = mesJoueurs(ligue);
  const moralMoyen = joueurs.reduce((s, j) => s + j.moral, 0) / Math.max(1, joueurs.length);
  const recents = (ligue.groupe?.historique ?? []).filter((h) => h.saison === ligue.saison).slice(-4);
  const repetitions = { motivant: 0, exigeant: 0, calme: 0, detendu: 0 } as Record<TonCauserie, number>;
  for (const h of recents) repetitions[h.ton]++;
  const indices: string[] = [];
  if (enjeu >= 2) indices.push(m.phase === 'playin' ? 'Match de play-in : tout se joue ce soir.' : 'Match de playoffs : la pression est maximale.');
  else if (enjeu > 1) indices.push('Gros match : tout le monde le regarde.');
  if (ecartNiveau > 1.5) indices.push('Vous êtes favoris sur le papier.');
  else if (ecartNiveau < -1.5) indices.push('Vous êtes outsiders : l’adversaire est plus fort.');
  else indices.push('Match équilibré sur le papier.');
  if (serie >= 3) indices.push(`Série de ${serie} victoires : attention au relâchement.`);
  if (serie <= -3) indices.push(`Série de ${-serie} défaites : le groupe doute.`);
  if (moralMoyen < 48) indices.push('Le moral du groupe est en berne.');
  else if (moralMoyen > 72) indices.push('Le groupe est sur un nuage.');
  const rep = (Object.keys(repetitions) as TonCauserie[]).find((t) => repetitions[t] >= 2);
  if (rep) indices.push(`Tu as souvent été ${LIBELLE_CAUSERIE[rep].nom.toLowerCase()} ces derniers temps : le message porte moins.`);
  return { matchId: m.id, adversaire: adv, enjeu, ecartNiveau, serie, moralMoyen, repetitions, indices };
}

export interface EffetCauserie {
  moral: number;
  forme: number;
  texte: string;
}

/** Effet d'un ton dans un contexte donné (avant la motivation du coach). */
export function effetCauserie(ton: TonCauserie, c: ContexteCauserie): EffetCauserie {
  let e: EffetCauserie;
  const favori = c.ecartNiveau > 1.5;
  const outsider = c.ecartNiveau < -1.5;
  switch (ton) {
    case 'motivant':
      e = c.enjeu > 1 || outsider ? { moral: 3, forme: 1, texte: 'Les joueurs sortent du vestiaire galvanisés.' } : { moral: 1, forme: 0, texte: 'Le discours passe, sans plus.' };
      break;
    case 'exigeant':
      if (c.moralMoyen < 45) e = { moral: -3, forme: -0.5, texte: 'Le groupe, déjà fragile, se crispe.' };
      else if (c.serie <= -2 || (favori && c.serie >= 3)) e = { moral: -1, forme: 1.5, texte: 'Le message est reçu : les joueurs sont concentrés.' };
      else e = { moral: -1, forme: 0.5, texte: 'Les joueurs acquiescent, un peu tendus.' };
      break;
    case 'calme':
      e = c.enjeu > 1 ? { moral: 0.5, forme: 1, texte: 'Ton sang-froid rassure le groupe.' } : { moral: 0.5, forme: 0, texte: 'Une causerie sobre, sans effet particulier.' };
      break;
    case 'detendu':
      if (c.moralMoyen < 50 || c.serie <= -3) e = { moral: 3, forme: 0, texte: 'La pression retombe : les joueurs sourient à nouveau.' };
      else if (favori) e = { moral: 1, forme: -1, texte: 'Le groupe prend le match un peu à la légère.' };
      else e = { moral: 1, forme: 0, texte: 'Bonne ambiance dans le vestiaire.' };
      break;
  }
  if (c.repetitions[ton] >= 2) {
    e = { moral: Math.min(e.moral, e.moral * 0.3), forme: Math.min(e.forme, e.forme * 0.3), texte: `${e.texte} Mais à force, le discours s’use.` };
  }
  return e;
}

export function choisirCauserie(ligue: Ligue, ton: TonCauserie | null): void {
  const c = contexteCauserie(ligue);
  const g = etatGroupe(ligue);
  if (!c || !ton) delete g.causerie;
  else g.causerie = { matchId: c.matchId, ton };
}

/** Juste avant mon match : la causerie choisie agit sur le moral et la forme. */
export function appliquerCauserie(ligue: Ligue): void {
  const g = ligue.groupe;
  if (!g?.causerie) return;
  const c = contexteCauserie(ligue);
  if (!c || c.matchId !== g.causerie.matchId) {
    if (!ligue.calendrier.some((m) => m.id === g.causerie!.matchId && !ligue.resultats[m.id])) delete g.causerie;
    return;
  }
  const ton = g.causerie.ton;
  const e = effetCauserie(ton, c);
  // Un coach motivateur fait mieux passer ses messages.
  const k = 0.7 + attributCoach(ligue, ligue.equipeJoueur, 'motivation') / 200;
  for (const j of mesJoueurs(ligue)) {
    j.moral = borne(j.moral + (e.moral > 0 ? e.moral * k : e.moral), 20, 95);
    j.forme = borne(j.forme + (e.forme > 0 ? e.forme * k : e.forme), -10, 10);
  }
  g.historique.push({ saison: ligue.saison, jour: ligue.jour, ton, texte: e.texte });
  if (g.historique.length > 40) g.historique.splice(0, g.historique.length - 40);
  delete g.causerie;
}
