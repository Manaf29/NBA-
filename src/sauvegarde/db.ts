// Sauvegarde locale dans IndexedDB (aucun serveur : tout reste sur l'appareil).

import type { Equipe } from '../moteur/types';
import { openDB, type IDBPDatabase } from 'idb';
import type { Ajustements } from '../moteur/editeur';
import { echelle } from '../moteur/notes';
import { migrerLigue, VERSION_SAUVEGARDE, type Ligue } from '../moteur/saison';

const NOM_BASE = 'nba-gm';
const MAGASIN = 'parties';
const REGLAGES = 'reglages';
const COPIES = 'copies';

export interface ResumePartie {
  id: string;
  equipeJoueur: string;
  /** mode Commissaire : aucune équipe */
  mode?: Ligue['mode'];
  saison: number;
  phase: Ligue['phase'];
  jour: number;
  majLe: string;
  /** ton équipe telle qu'elle est dans la partie (utile pour une franchise d'expansion) */
  equipe?: Equipe;
}

let base: Promise<IDBPDatabase> | null = null;

function connecter(): Promise<IDBPDatabase> {
  base ??= openDB(NOM_BASE, 3, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(MAGASIN)) db.createObjectStore(MAGASIN, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(REGLAGES)) db.createObjectStore(REGLAGES);
      if (!db.objectStoreNames.contains(COPIES)) db.createObjectStore(COPIES, { keyPath: 'id' });
    },
    // Safari (iPhone) ferme parfois la connexion (onglet en arrière-plan, mémoire) : on en rouvrira une.
    terminated() {
      base = null;
    },
  }).then((db) => {
    db.addEventListener('close', () => (base = null));
    db.addEventListener('versionchange', () => {
      db.close();
      base = null;
    });
    return db;
  });
  base.catch(() => (base = null));
  return base;
}

type Operations = Pick<IDBPDatabase, 'get' | 'put' | 'getAll' | 'delete'>;

/**
 * La base, avec une seconde chance : si la connexion est en train de se fermer (« The database connection
 * is closing », fréquent sur iPhone), on rouvre une connexion neuve et on refait l'opération.
 */
async function ouvrir(): Promise<Operations> {
  const db = await connecter();
  const reessayer =
    <K extends keyof Operations>(nom: K) =>
    async (...args: unknown[]) => {
      try {
        return await (db[nom] as (...a: unknown[]) => Promise<unknown>).apply(db, args);
      } catch (e) {
        const err = e as { name?: string; message?: string };
        if (err?.name !== 'InvalidStateError' && err?.name !== 'TransactionInactiveError' && !/clos/i.test(err?.message ?? '')) throw e;
        base = null;
        const neuve = await connecter();
        return (neuve[nom] as (...a: unknown[]) => Promise<unknown>).apply(neuve, args);
      }
    };
  return { get: reessayer('get'), put: reessayer('put'), getAll: reessayer('getAll'), delete: reessayer('delete') } as unknown as Operations;
}

export async function sauvegarder(ligue: Ligue): Promise<void> {
  const db = await ouvrir();
  ligue.majLe = new Date().toISOString();
  await db.put(MAGASIN, ligue);
}

export async function charger(id: string): Promise<Ligue | null> {
  const db = await ouvrir();
  const ligue = (await db.get(MAGASIN, id)) as Ligue | undefined;
  if (!ligue) return null;
  migrerLigue(ligue);
  if (ligue.version !== VERSION_SAUVEGARDE) {
    throw new Error(`Sauvegarde d'une ancienne version (${ligue.version}), incompatible avec cette version du jeu.`);
  }
  return ligue;
}

export async function listerParties(): Promise<ResumePartie[]> {
  const db = await ouvrir();
  const toutes = (await db.getAll(MAGASIN)) as Ligue[];
  return toutes
    .map((l) => ({
      id: l.id,
      equipeJoueur: l.equipeJoueur,
      mode: l.mode,
      saison: l.saison,
      phase: l.phase,
      jour: l.jour,
      majLe: l.majLe,
      equipe: l.equipes.find((e) => e.id === l.equipeJoueur),
    }))
    .sort((a, b) => b.majLe.localeCompare(a.majLe));
}

export async function supprimer(id: string): Promise<void> {
  const db = await ouvrir();
  await db.delete(MAGASIN, id);
}

/** Tes ajustements de notes, gardés pour toutes tes futures parties. */
export async function chargerAjustements(): Promise<Ajustements> {
  const db = await ouvrir();
  const aj = ((await db.get(REGLAGES, 'ajustements')) as Ajustements | undefined) ?? {};
  // Retouches faites avant la nouvelle échelle des notes (décembre 2026) : on les convertit une fois.
  if ((await db.get(REGLAGES, 'echelle')) !== 2) {
    for (const a of Object.values(aj)) {
      if (a.general !== undefined) a.general = Math.round(echelle(a.general));
      if (a.potentiel !== undefined) a.potentiel = Math.round(echelle(a.potentiel));
    }
    await db.put(REGLAGES, aj, 'ajustements');
    await db.put(REGLAGES, 2, 'echelle');
  }
  return aj;
}

export async function sauvegarderAjustements(aj: Ajustements): Promise<void> {
  const db = await ouvrir();
  await db.put(REGLAGES, aj, 'ajustements');
}

// ---------------------------------------------------------------------------------------------
// Sauvegardes manuelles : des copies de la partie à un moment donné, pour y revenir plus tard.

export interface CopiePartie {
  id: string;
  /** la partie dont c'est une copie */
  ligueId: string;
  nom: string;
  creeLe: string;
  saison: number;
  phase: Ligue['phase'];
  jour: number;
  ligue: Ligue;
}

export type ResumeCopie = Omit<CopiePartie, 'ligue'>;

/** Nombre maximum de sauvegardes manuelles par partie (elles prennent de la place dans le navigateur). */
export const COPIES_MAX = 10;

/** Enregistre une copie de la partie telle qu'elle est maintenant. */
export async function creerCopie(ligue: Ligue, nom: string): Promise<string | null> {
  const db = await ouvrir();
  const existantes = await listerCopies(ligue.id);
  if (existantes.length >= COPIES_MAX) return `${COPIES_MAX} sauvegardes au maximum par partie : supprimes-en une d'abord.`;
  const copie: CopiePartie = {
    id: `${ligue.id}~${Date.now().toString(36)}`,
    ligueId: ligue.id,
    nom: nom.trim() || 'Sauvegarde',
    creeLe: new Date().toISOString(),
    saison: ligue.saison,
    phase: ligue.phase,
    jour: ligue.jour,
    ligue: structuredClone(ligue),
  };
  await db.put(COPIES, copie);
  return null;
}

/** Les sauvegardes manuelles d'une partie, de la plus récente à la plus ancienne. */
export async function listerCopies(ligueId: string): Promise<ResumeCopie[]> {
  const db = await ouvrir();
  const toutes = (await db.getAll(COPIES)) as CopiePartie[];
  return toutes
    .filter((c) => c.ligueId === ligueId)
    .map(({ ligue: _l, ...r }) => r)
    .sort((a, b) => b.creeLe.localeCompare(a.creeLe));
}

/** Revient à une sauvegarde manuelle : la partie en cours est remplacée par la copie. */
export async function restaurerCopie(id: string): Promise<Ligue | null> {
  const db = await ouvrir();
  const c = (await db.get(COPIES, id)) as CopiePartie | undefined;
  if (!c) return null;
  const ligue = structuredClone(c.ligue);
  migrerLigue(ligue);
  if (ligue.version !== VERSION_SAUVEGARDE) throw new Error('Cette sauvegarde vient d’une version du jeu incompatible.');
  await sauvegarder(ligue);
  return ligue;
}

export async function supprimerCopie(id: string): Promise<void> {
  const db = await ouvrir();
  await db.delete(COPIES, id);
}

/** Supprime une partie et toutes ses sauvegardes manuelles. */
export async function supprimerAvecCopies(id: string): Promise<void> {
  const db = await ouvrir();
  for (const c of await listerCopies(id)) await db.delete(COPIES, c.id);
  await db.delete(MAGASIN, id);
}

// ---------------------------------------------------------------------------------------------
// Fichier : exporter la partie pour la garder de côté (ou la passer sur un autre appareil).

export function exporterFichier(ligue: Ligue): { nom: string; contenu: string } {
  const e = ligue.equipes.find((x) => x.id === ligue.equipeJoueur);
  const date = new Date().toISOString().slice(0, 10);
  return {
    nom: `nba-gm-${e?.id ?? (ligue.mode === 'commissaire' ? 'commissaire' : 'partie')}-${ligue.saison}-${date}.json`,
    contenu: JSON.stringify({ format: 'nba-gm', ligue }),
  };
}

/** Lit un fichier exporté et l'ajoute aux parties (comme une nouvelle partie si elle existe déjà). */
export async function importerFichier(texte: string): Promise<Ligue> {
  let donnees: unknown;
  try {
    donnees = JSON.parse(texte);
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde lisible.');
  }
  const ligue = (donnees as { format?: string; ligue?: Ligue })?.ligue;
  if ((donnees as { format?: string })?.format !== 'nba-gm' || !ligue?.id || !ligue.joueurs)
    throw new Error(`Ce fichier n’est pas une sauvegarde de Front Office 27.`);
  migrerLigue(ligue);
  if (ligue.version !== VERSION_SAUVEGARDE) throw new Error('Cette sauvegarde vient d’une version du jeu incompatible.');
  const db = await ouvrir();
  if (await db.get(MAGASIN, ligue.id)) ligue.id = `${ligue.id}-import-${Date.now().toString(36)}`;
  await sauvegarder(ligue);
  return ligue;
}
