// Pont entre l'éditeur de notes et la sauvegarde : tes corrections sont gardées pour toutes tes parties.

import { chargerJoueurs } from '../moteur/donnees';
import { ajustementDe, type Ajustements } from '../moteur/editeur';
import type { Joueur } from '../moteur/types';
import { chargerAjustements, sauvegarderAjustements } from '../sauvegarde/db';

let origines: Map<string, Joueur> | null = null;

/** Le joueur tel que calculé depuis les stats réelles, sans aucune retouche. */
export function origine(id: string): Joueur | undefined {
  origines ??= new Map(chargerJoueurs().map((j) => [j.id, j]));
  return origines.get(id);
}

/** Enregistre (ou efface) les retouches d'un joueur dans tes réglages globaux. */
export async function memoriser(joueurs: Joueur[]): Promise<void> {
  const aj = await chargerAjustements();
  for (const j of joueurs) {
    const o = origine(j.id);
    if (!o) continue;
    const a = ajustementDe(j, o);
    if (a) aj[j.id] = a;
    else delete aj[j.id];
  }
  await sauvegarderAjustements(aj);
}

/** Remet un joueur sur ses notes calculées depuis les stats. */
export function reinitialiser(j: Joueur): void {
  const o = origine(j.id);
  if (!o) return;
  j.attributs = { ...o.attributs };
  j.general = o.general;
  j.potentiel = o.potentiel;
  delete j.archetype;
  delete j.generalManuel;
}

export function telechargerJson(nom: string, donnees: unknown): void {
  const blob = new Blob([JSON.stringify(donnees, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function lireJson(fichier: File): Promise<Ajustements> {
  return fichier.text().then((t) => {
    const d = JSON.parse(t);
    if (typeof d !== 'object' || d === null || Array.isArray(d)) throw new Error('Fichier invalide');
    return d as Ajustements;
  });
}
