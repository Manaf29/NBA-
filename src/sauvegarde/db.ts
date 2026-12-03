// Sauvegarde locale dans IndexedDB (aucun serveur : tout reste sur l'appareil).

import { openDB, type IDBPDatabase } from 'idb';
import type { Ajustements } from '../moteur/editeur';
import { migrerLigue, VERSION_SAUVEGARDE, type Ligue } from '../moteur/saison';

const NOM_BASE = 'nba-gm';
const MAGASIN = 'parties';
const REGLAGES = 'reglages';

export interface ResumePartie {
  id: string;
  equipeJoueur: string;
  saison: number;
  phase: Ligue['phase'];
  jour: number;
  majLe: string;
}

let base: Promise<IDBPDatabase> | null = null;

function ouvrir(): Promise<IDBPDatabase> {
  base ??= openDB(NOM_BASE, 2, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(MAGASIN)) db.createObjectStore(MAGASIN, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(REGLAGES)) db.createObjectStore(REGLAGES);
    },
  });
  return base;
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
    .map((l) => ({ id: l.id, equipeJoueur: l.equipeJoueur, saison: l.saison, phase: l.phase, jour: l.jour, majLe: l.majLe }))
    .sort((a, b) => b.majLe.localeCompare(a.majLe));
}

export async function supprimer(id: string): Promise<void> {
  const db = await ouvrir();
  await db.delete(MAGASIN, id);
}

/** Tes ajustements de notes, gardés pour toutes tes futures parties. */
export async function chargerAjustements(): Promise<Ajustements> {
  const db = await ouvrir();
  return ((await db.get(REGLAGES, 'ajustements')) as Ajustements | undefined) ?? {};
}

export async function sauvegarderAjustements(aj: Ajustements): Promise<void> {
  const db = await ouvrir();
  await db.put(REGLAGES, aj, 'ajustements');
}
