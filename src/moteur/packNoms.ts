// Pack de données « noms réels ». Le jeu sort avec une ligue aux noms proches (Lakerz, LeBrun Jaymes…) ;
// le joueur peut importer un fichier qui remet les vrais noms (ligue, équipes, joueurs, légendes, salles, médias, clubs).
// Le fichier n'est pas livré avec le jeu : chacun le fabrique ou le récupère de son côté.

import equipesJson from '../data/equipes.json';
import joueursJson from '../data/joueurs.json';
import maillotsJson from '../data/maillots_retires.json';
import titresJson from '../data/titres_reels.json';
import sallesJson from '../data/salles.json';
import mediasJson from '../data/medias.json';
import clubsJson from '../data/clubs_internationaux.json';
import { definirNomsLigue, NOM_LIGUE_DEFAUT, NOM_LIGUE_DEV_DEFAUT } from './marque';
import type { Ligue } from './saison';

export interface PackNoms {
  format: 'front-office-pack-noms';
  version: number;
  description?: string;
  ligue?: { nom?: string; dev?: string };
  /** id de l'équipe → surnom (« Lakers ») ; « anciens » : ancien nom fictif → ancien nom réel */
  equipes?: Record<string, string | Record<string, string>>;
  /** id du joueur → nom */
  joueurs?: Record<string, string>;
  /** nom fictif d'une légende → vrai nom */
  personnes?: Record<string, string>;
  /** id de l'équipe (ou « ville:Seattle ») → salle */
  salles?: Record<string, { nom: string; wiki?: string }>;
  /** id du média → nom */
  medias?: Record<string, string>;
  /** id du club → nom */
  clubs?: Record<string, string>;
}

type Salle = { nom: string; wiki?: string };
type DonneesSalles = { salles: Record<string, Salle>; villes: { ville: string; salle: Salle }[] };
type Club = { id: string; nom: string };

const EQUIPES = equipesJson as { id: string; nom: string }[];
const JOUEURS = joueursJson as { id: string; nom: string }[];
const MAILLOTS = maillotsJson as unknown as Record<string, [string, string][]>;
const TITRES = titresJson as unknown as Record<string, [number, string][]>;
const SALLES = sallesJson as unknown as DonneesSalles;
const MEDIAS = mediasJson as { id: string; media: string }[];
const CLUBS = clubsJson as unknown as Record<string, Club[]>;

/** Les noms fictifs livrés avec le jeu, gardés pour pouvoir retirer un pack. */
const FICTIFS = {
  equipes: new Map(EQUIPES.map((e) => [e.id, e.nom])),
  joueurs: new Map(JOUEURS.map((j) => [j.id, j.nom])),
  maillots: structuredClone(MAILLOTS),
  titres: structuredClone(TITRES),
  salles: new Map(Object.entries(SALLES.salles).map(([k, s]) => [k, { nom: s.nom, wiki: s.wiki }])),
  villes: new Map(SALLES.villes.map((v) => [v.ville, { nom: v.salle.nom, wiki: v.salle.wiki }])),
  medias: new Map(MEDIAS.map((m) => [m.id, m.media])),
  clubs: new Map(Object.values(CLUBS).flatMap((l) => (Array.isArray(l) ? l.map((c) => [c.id, c.nom] as const) : []))),
};

let actif: PackNoms | null = null;

export function packActif(): PackNoms | null {
  return actif;
}

/** Vérifie qu'un fichier importé est bien un pack de noms (lève une erreur lisible sinon). */
export function lirePack(texte: string): PackNoms {
  let d: unknown;
  try {
    d = JSON.parse(texte);
  } catch {
    throw new Error('Ce fichier n’est pas un fichier JSON valide.');
  }
  const p = d as PackNoms;
  if (!p || typeof p !== 'object' || p.format !== 'front-office-pack-noms') throw new Error('Ce fichier n’est pas un pack de noms Front Office.');
  const texteOk = (x: unknown) => typeof x === 'string' && x.length > 0 && x.length < 80;
  for (const cle of ['joueurs', 'personnes', 'medias', 'clubs'] as const) {
    const t = p[cle];
    if (t !== undefined && (typeof t !== 'object' || Object.values(t).some((v) => !texteOk(v)))) throw new Error(`Pack invalide (${cle}).`);
  }
  return p;
}

/** Active un pack (ou le retire avec null) pour les données de base : légendes, salles, médias, clubs, nom de la ligue. */
export function activerPack(p: PackNoms | null): void {
  actif = p;
  definirNomsLigue(p?.ligue?.nom ?? NOM_LIGUE_DEFAUT, p?.ligue?.dev ?? NOM_LIGUE_DEV_DEFAUT);
  const personne = (n: string) => p?.personnes?.[n] ?? n;
  for (const [eq, liste] of Object.entries(FICTIFS.maillots)) MAILLOTS[eq] = liste.map(([num, nom]) => [num, personne(nom)]);
  const anciens = (p?.equipes?.anciens ?? {}) as Record<string, string>;
  for (const [eq, liste] of Object.entries(FICTIFS.titres)) {
    if (Array.isArray(liste)) TITRES[eq] = liste.map(([an, nom]) => [an, nom ? (anciens[nom] ?? nom) : nom]);
  }
  for (const [k, f] of FICTIFS.salles) {
    const r = p?.salles?.[k];
    SALLES.salles[k].nom = r?.nom ?? f.nom;
    SALLES.salles[k].wiki = r?.wiki ?? f.wiki;
  }
  for (const v of SALLES.villes) {
    const f = FICTIFS.villes.get(v.ville)!;
    const r = p?.salles?.['ville:' + v.ville];
    v.salle.nom = r?.nom ?? f.nom;
    v.salle.wiki = r?.wiki ?? f.wiki;
  }
  for (const m of MEDIAS) m.media = p?.medias?.[m.id] ?? FICTIFS.medias.get(m.id)!;
  for (const l of Object.values(CLUBS)) if (Array.isArray(l)) for (const c of l) c.nom = p?.clubs?.[c.id] ?? FICTIFS.clubs.get(c.id)!;
}

/** Nom d'une équipe de la base, avec le pack actif. */
function nomEquipe(id: string): string | undefined {
  const r = actif?.equipes?.[id];
  return typeof r === 'string' ? r : FICTIFS.equipes.get(id);
}

/**
 * Renomme une partie avec le pack actif (ou remet les noms fictifs sans pack). Seuls les noms d'origine sont
 * touchés : une équipe renommée par le commissaire ou un joueur modifié dans l'éditeur garde son nom.
 */
export function renommerPartie(ligue: Ligue, pack: PackNoms | null = actif, ancien: PackNoms | null = pack ? null : packRetire()): boolean {
  let change = false;
  const reelEquipe = (id: string) => (typeof pack?.equipes?.[id] === 'string' ? (pack.equipes[id] as string) : undefined);
  for (const e of ligue.equipes) {
    const f = FICTIFS.equipes.get(e.id);
    if (!f) continue;
    const possibles = [f, reelEquipe(e.id), typeof ancien?.equipes?.[e.id] === 'string' ? (ancien.equipes[e.id] as string) : undefined];
    const cible = reelEquipe(e.id) ?? f;
    if (e.nom !== cible && possibles.includes(e.nom)) {
      e.nom = cible;
      change = true;
    }
  }
  const renommer = (o: { nom: string }, id: string) => {
    const f = FICTIFS.joueurs.get(id);
    if (!f) return;
    const cible = pack?.joueurs?.[id] ?? f;
    if (o.nom !== cible && (o.nom === f || o.nom === pack?.joueurs?.[id] || o.nom === ancien?.joueurs?.[id])) {
      o.nom = cible;
      change = true;
    }
  };
  for (const j of Object.values(ligue.joueurs)) renommer(j, j.id);
  for (const r of ligue.retraites ?? []) {
    renommer(r, r.joueurId);
    if (r.joueur) renommer(r.joueur, r.joueurId);
  }
  for (const [id, s] of Object.entries(ligue.salles?.parEquipe ?? {})) {
    const f = FICTIFS.salles.get(id);
    const r = pack?.salles?.[id];
    if (!f) continue;
    const cible = r ?? f;
    if (s.nom !== cible.nom && (s.nom === f.nom || s.nom === r?.nom || s.nom === ancien?.salles?.[id]?.nom)) {
      s.nom = cible.nom;
      s.wiki = cible.wiki;
      change = true;
    }
  }
  return change;
}

export const nomEquipeBase = nomEquipe;

const CLE = 'fo27-pack-noms';

function packRetire(): PackNoms | null {
  try {
    const t = localStorage.getItem(CLE + '-retire');
    return t ? lirePack(t) : null;
  } catch {
    return null;
  }
}

/** Pack enregistré sur cet appareil (importé une fois, gardé pour toutes les parties). */
export function packEnregistre(): PackNoms | null {
  try {
    const t = localStorage.getItem(CLE);
    return t ? lirePack(t) : null;
  } catch {
    return null;
  }
}

/** Enregistre (ou retire) le pack sur cet appareil et l'active tout de suite. Renvoie l'ancien pack. */
export function changerPack(p: PackNoms | null): PackNoms | null {
  const ancien = actif;
  try {
    if (p) localStorage.setItem(CLE, JSON.stringify(p));
    else localStorage.removeItem(CLE);
    // Pack retiré : on garde ses noms pour remettre ceux du jeu dans les parties déjà renommées.
    if (!p && ancien) localStorage.setItem(CLE + '-retire', JSON.stringify(ancien));
  } catch {
    // stockage plein ou indisponible : le pack reste actif pour cette session
  }
  activerPack(p);
  return ancien;
}
