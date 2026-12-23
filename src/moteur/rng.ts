// Générateur aléatoire déterministe (mulberry32) : une même graine donne la même saison.

export class Aleatoire {
  private etat: number;

  constructor(graine: number) {
    this.etat = graine >>> 0;
  }

  get graine(): number {
    return this.etat;
  }

  /** Nombre dans [0, 1). */
  suivant(): number {
    this.etat = (this.etat + 0x6d2b79f5) >>> 0;
    let t = this.etat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  entre(min: number, max: number): number {
    return min + (max - min) * this.suivant();
  }

  entier(min: number, max: number): number {
    return Math.floor(this.entre(min, max + 1));
  }

  chance(p: number): boolean {
    return this.suivant() < p;
  }

  /** Loi normale (Box-Muller). */
  normale(moyenne = 0, ecart = 1): number {
    const u = Math.max(this.suivant(), 1e-12);
    const v = this.suivant();
    return moyenne + ecart * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /** Choix pondéré : renvoie l'index. */
  indexPondere(poids: number[]): number {
    let total = 0;
    for (const p of poids) total += Math.max(0, p);
    if (total <= 0) return Math.floor(this.suivant() * poids.length);
    let r = this.suivant() * total;
    for (let i = 0; i < poids.length; i++) {
      r -= Math.max(0, poids[i]);
      if (r < 0) return i;
    }
    return poids.length - 1;
  }

  melanger<T>(tableau: T[]): T[] {
    for (let i = tableau.length - 1; i > 0; i--) {
      const j = Math.floor(this.suivant() * (i + 1));
      [tableau[i], tableau[j]] = [tableau[j], tableau[i]];
    }
    return tableau;
  }
}

/** Petit hachage stable d'une chaîne, pour donner une touche individuelle déterministe. */
export function hacher(texte: string): number {
  let h = 2166136261;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Valeur stable dans [-1, 1] dérivée d'un texte et d'un sel. */
export function bruitStable(texte: string, sel: string): number {
  return (hacher(texte + '#' + sel) / 4294967295) * 2 - 1;
}

/**
 * Même chose, mais en repartant d'une graine (état du hachage déjà calculé) : les joueurs de la base gardent
 * exactement leurs notes même quand leur nom (et donc leur identifiant) change.
 */
export function bruitDepuisGraine(graine: number, sel: string): number {
  let h = graine >>> 0;
  const texte = '#' + sel;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
