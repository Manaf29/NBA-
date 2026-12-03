// Éditeur de notes : le joueur (toi) peut corriger n'importe quelle note, le potentiel et le profil.
// Les corrections sont des « ajustements » appliqués par-dessus les notes calculées depuis les stats.

import { ATTRIBUTS, calculerGeneral } from './notes';
import type { Attributs, CleAttribut, Joueur, JoueurSource } from './types';

export interface AjustementJoueur {
  attributs?: Partial<Attributs>;
  general?: number;
  potentiel?: number;
  archetype?: string;
}

export type Ajustements = Record<string, AjustementJoueur>;

const borne = (x: number) => Math.max(25, Math.min(99, Math.round(x)));

/** Attributs qui suivent la note générale quand on la change (pas l'endurance ni le mental « de caractère »). */
export const SUIVENT_GENERAL: CleAttribut[] = ATTRIBUTS.map((a) => a.cle).filter(
  (c) => !['endurance', 'ethique', 'leadership', 'vitesse', 'detente', 'force'].includes(c),
);

function source(j: Joueur): JoueurSource {
  return { id: j.id, nom: j.nom, equipe: j.equipeId, poste: j.poste, age: j.age, taille: j.taille, stats: j.reference, profil: j.profil, rookie: j.genere ? undefined : j.rookie, draft: j.genere ? undefined : j.draft };
}

/** Note générale recalculée à partir des attributs actuels. */
export function generalCalcule(j: Joueur): number {
  return calculerGeneral(source(j), j.attributs);
}

/**
 * Fixe la note générale. Si `suivreAttributs`, les attributs de jeu bougent ensemble jusqu'à ce que
 * la note calculée tombe sur la valeur voulue : un 97 joue vraiment comme un 97, et la note reste
 * cohérente avec ses attributs (on peut ensuite retoucher un attribut et voir la note bouger).
 * Sinon, seule la note affichée change (note « manuelle »).
 */
export function fixerGeneral(j: Joueur, valeur: number, suivreAttributs = true): void {
  const cible = Math.max(35, Math.min(99, Math.round(valeur)));
  if (suivreAttributs) {
    const poids = Object.fromEntries(SUIVENT_GENERAL.map((c) => [c, 1])) as Partial<Record<CleAttribut, number>>;
    if (ajusterVersNote(j, cible, poids)) delete j.generalManuel;
    else j.generalManuel = true; // note impossible à atteindre par les attributs (bornes 25-99)
  } else {
    j.generalManuel = true;
  }
  j.general = cible;
  if (j.potentiel < j.general) j.potentiel = j.general;
}

/**
 * Déplace les attributs (chacun selon son poids : 1 = bouge normalement, 2 = bouge deux fois plus)
 * jusqu'à ce que la note calculée vaille `cible`. Renvoie vrai si la cible est atteinte.
 */
export function ajusterVersNote(j: Joueur, cible: number, poids: Partial<Record<CleAttribut, number>>): boolean {
  const depart = { ...j.attributs };
  const essayer = (d: number) => {
    for (const [c, w] of Object.entries(poids) as [CleAttribut, number][]) j.attributs[c] = borne(depart[c] + d * w);
    return generalCalcule(j);
  };
  let bas = -60;
  let haut = 60;
  for (let i = 0; i < 30; i++) {
    const milieu = (bas + haut) / 2;
    if (essayer(milieu) < cible) bas = milieu;
    else haut = milieu;
  }
  const obtenue = essayer(haut);
  if (obtenue !== cible) {
    const autre = essayer(bas);
    if (autre === cible) return true;
    if (Math.abs(obtenue - cible) <= Math.abs(autre - cible)) essayer(haut);
  }
  return generalCalcule(j) === cible;
}

export function fixerAttribut(j: Joueur, cle: CleAttribut, valeur: number, recalculer = true): void {
  j.attributs[cle] = borne(valeur);
  if (recalculer && !j.generalManuel) j.general = generalCalcule(j);
}

export function fixerPotentiel(j: Joueur, valeur: number): void {
  j.potentiel = Math.max(j.general, Math.max(35, Math.min(99, Math.round(valeur))));
}

/** Résume l'état actuel d'un joueur sous forme d'ajustement (pour le garder pour les prochaines parties). */
export function ajustementDe(j: Joueur, origine: Joueur): AjustementJoueur | null {
  const aj: AjustementJoueur = {};
  const attrs: Partial<Attributs> = {};
  for (const { cle } of ATTRIBUTS) if (j.attributs[cle] !== origine.attributs[cle]) attrs[cle] = j.attributs[cle];
  if (Object.keys(attrs).length) aj.attributs = attrs;
  if (j.generalManuel && j.general !== origine.general) aj.general = j.general;
  if (j.potentiel !== origine.potentiel) aj.potentiel = j.potentiel;
  if (j.archetype) aj.archetype = j.archetype;
  return Object.keys(aj).length ? aj : null;
}

/** Applique un ajustement enregistré à un joueur fraîchement créé. */
export function appliquerAjustement(j: Joueur, aj: AjustementJoueur): void {
  if (aj.attributs) for (const [c, v] of Object.entries(aj.attributs)) j.attributs[c as CleAttribut] = borne(v as number);
  if (aj.general !== undefined) {
    j.general = aj.general;
    j.generalManuel = true;
  } else if (aj.attributs) {
    j.general = generalCalcule(j);
  }
  if (aj.potentiel !== undefined) j.potentiel = Math.max(j.general, aj.potentiel);
  else if (j.potentiel < j.general) j.potentiel = j.general;
  if (aj.archetype) j.archetype = aj.archetype;
}
