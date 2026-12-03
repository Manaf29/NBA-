// Sauvegarde locale dans IndexedDB (aucun serveur : tout reste sur l'appareil).

import type { Equipe } from '../moteur/types';
import { openDB, type IDBPDatabase } from 'idb';
import type { Ajustements } from '../moteur/editeur';
import { echelle } from '../moteur/notes';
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
  /** ton équipe telle qu'elle est dans la partie (utile pour une franchise d'expansion) */
  equipe?: Equipe;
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
    .map((l) => ({ id: l.id, equipeJoueur: l.equipeJoueur, saison: l.saison, phase: l.phase, jour: l.jour, majLe: l.majLe, equipe: l.equipes.find((e) => e.id === l.equipeJoueur) }))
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
