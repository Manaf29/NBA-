// Noms de la ligue affichés dans le jeu. Le jeu n'a pas de licence : la ligue a un nom à elle.
// Un pack de données (noms réels) peut les remplacer : voir packNoms.ts.

/** Nom court de la ligue (« Finales PBL », « champion PBL »). */
export let LIGUE = 'PBL';
/** Ligue de développement (équipes réserves). */
export let LIGUE_DEV = 'Ligue de développement';

export const NOM_LIGUE_DEFAUT = LIGUE;
export const NOM_LIGUE_DEV_DEFAUT = LIGUE_DEV;

export function definirNomsLigue(nom: string, dev: string): void {
  LIGUE = nom.trim() || NOM_LIGUE_DEFAUT;
  LIGUE_DEV = dev.trim() || NOM_LIGUE_DEV_DEFAUT;
}
