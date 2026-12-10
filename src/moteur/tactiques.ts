// Tactiques d'équipe (cahier des charges, section 7) : attaque, défense et rotation.
// Elles pèsent sur chaque possession, avec des contres tactiques (une zone contre une équipe qui shoote mal
// à 3 pts, un switch qui casse le pick & roll, une prise à deux qui libère les shooteurs…).

import type { Joueur } from './types';

export type Rythme = 'lent' | 'normal' | 'rapide';
export type SystemeAttaque = 'equilibre' | 'isolation' | 'pickandroll' | 'motion' | 'interieur';
export type Volume3 = 'faible' | 'normal' | 'eleve';
export type SystemeDefense = 'individuelle' | 'zone23' | 'zone32' | 'press' | 'switch';

export interface Tactique {
  rythme: Rythme;
  attaque: SystemeAttaque;
  volume3: Volume3;
  defense: SystemeDefense;
  /** prise à deux systématique sur la star adverse */
  priseADeux: boolean;
  /** cinq de départ choisi à la main (sinon automatique) */
  cinq?: string[];
  /** l'ordre du cinq suit les postes du terrain (meneur, arrière, ailier, ailier fort, pivot), réglé par toi */
  cinqOrdonne?: boolean;
  /** minutes cibles par joueur (sinon automatiques) */
  minutes?: Record<string, number>;
  /** joueurs sur le terrain dans les fins de match serrées */
  finDeMatch?: string[];
}

/** Un plan de jeu enregistré par le joueur (ex. « Contre les gros », « Small ball »). */
export interface PlanTactique {
  nom: string;
  tactique: Tactique;
  /** saison et jour de la dernière sauvegarde */
  saison: number;
  jour: number;
}

export const TACTIQUE_DEFAUT: Tactique = { rythme: 'normal', attaque: 'equilibre', volume3: 'normal', defense: 'individuelle', priseADeux: false };

export const LIBELLES = {
  rythme: { lent: 'Lent (contrôle)', normal: 'Normal', rapide: 'Rapide (transition)' } as Record<Rythme, string>,
  attaque: {
    equilibre: 'Équilibrée',
    isolation: 'Isolation (la star crée)',
    pickandroll: 'Pick & roll',
    motion: 'Motion offense (circulation)',
    interieur: 'Jeu intérieur',
  } as Record<SystemeAttaque, string>,
  volume3: { faible: 'Faible', normal: 'Normal', eleve: 'Élevé' } as Record<Volume3, string>,
  defense: {
    individuelle: 'Individuelle',
    zone23: 'Zone 2-3',
    zone32: 'Zone 3-2',
    press: 'Press tout terrain',
    switch: 'Switch sur tous les écrans',
  } as Record<SystemeDefense, string>,
};

export const EXPLICATIONS: Record<string, string> = {
  lent: 'Moins de possessions, moins de fatigue. Utile pour une équipe moins forte (moins de possessions = plus de hasard).',
  rapide: 'Plus de possessions et de paniers faciles en transition, mais plus de fatigue et de pertes de balle.',
  isolation: 'Ta star prend plus de tirs. Efficace avec un grand créateur, moins de passes décisives. Exploite les défenses switch.',
  pickandroll: 'Demande un bon meneur passeur et un intérieur finisseur. Cassé par une défense switch.',
  motion: 'Le ballon circule : plus de passes, moins de pertes, des tirs mieux répartis. Idéal avec de bons passeurs.',
  interieur: 'On attaque le cercle avec les intérieurs. Souffre contre une zone 2-3.',
  zone23: 'Protège le cercle mais laisse des tirs à 3 pts. Redoutable contre une équipe qui shoote mal.',
  zone32: 'Gêne les shooteurs extérieurs, mais ouvre la mi-distance et un peu la raquette.',
  press: 'Provoque des pertes de balle, mais fatigue tes joueurs et concède des paniers faciles quand elle est cassée.',
  switch: 'Neutralise le pick & roll si tes joueurs sont polyvalents ; les isolations en profitent.',
  priseADeux: 'La star adverse tire moins et moins bien, mais ses coéquipiers ont des tirs ouverts.',
};

const moyenne = (l: number[]) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);

/** Tactique choisie par l'IA d'après son effectif : elle joue sur ses forces. */
export function tactiqueAuto(joueurs: Joueur[]): Tactique {
  const tries = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 8);
  const top = tries[0];
  const tir3 = moyenne(tries.map((j) => j.attributs.tir3));
  const passe = moyenne(tries.map((j) => j.attributs.passe));
  const vitesse = moyenne(tries.map((j) => j.attributs.vitesse));
  const meneur = tries.filter((j) => j.poste === 'PG' || j.poste === 'SG').sort((a, b) => b.attributs.passe - a.attributs.passe)[0];
  const grand = tries.filter((j) => j.poste === 'C' || j.poste === 'PF').sort((a, b) => b.attributs.finition - a.attributs.finition)[0];
  let attaque: SystemeAttaque = 'equilibre';
  if (top && top.general >= 88 && top.tendances.usage >= 30) attaque = 'isolation';
  else if (meneur && grand && meneur.attributs.passe >= 78 && grand.attributs.finition >= 74) attaque = 'pickandroll';
  else if (passe >= 66) attaque = 'motion';
  else if (grand && grand.attributs.finition >= 84 && tir3 < 66) attaque = 'interieur';
  return {
    rythme: vitesse >= 74 ? 'rapide' : vitesse <= 64 ? 'lent' : 'normal',
    attaque,
    volume3: tir3 >= 72 ? 'eleve' : tir3 <= 62 ? 'faible' : 'normal',
    defense: 'individuelle',
    priseADeux: false,
  };
}

/**
 * Ajustement de l'IA avant le match, selon l'adversaire (contres tactiques) : zone contre une équipe qui shoote
 * mal, prise à deux sur une superstar, switch contre une équipe de pick & roll.
 */
export function ajusterContre(t: Tactique, adversaires: Joueur[], hasard: number): Tactique {
  const tries = [...adversaires].sort((a, b) => b.general - a.general).slice(0, 8);
  const tir3 = moyenne(tries.map((j) => j.attributs.tir3));
  const star = tries[0];
  const res = { ...t };
  if (tir3 < 66 && hasard < 0.6) res.defense = 'zone23';
  else if (star && star.general >= 92 && hasard > 0.55) res.priseADeux = true;
  else if (hasard < 0.12) res.defense = 'switch';
  return res;
}

/** Effets chiffrés d'un duel tactique (attaque de A contre défense de B), utilisés par le moteur. */
export interface EffetsTactiques {
  /** multiplicateur de durée de possession */
  duree: number;
  /** multiplicateur du taux de pertes de balle */
  pertes: number;
  /** multiplicateur de la part de tirs à 3 pts */
  part3: number;
  /** ajout à la part de tirs au cercle (pris sur la mi-distance) */
  partCercle: number;
  /** bonus de réussite par type de tir */
  p3: number;
  pMi: number;
  pCercle: number;
  /** exposant de concentration des tirs (1,25 = normal ; plus haut = la star tire plus) */
  concentration: number;
  /** multiplicateur des passes décisives */
  passes: number;
  /** multiplicateur de fatigue pour l'attaque et la défense */
  fatigueAtt: number;
  fatigueDef: number;
}

export function effets(att: Tactique, def: Tactique, attaquants: Joueur[], defenseurs: Joueur[]): EffetsTactiques {
  const e: EffetsTactiques = {
    duree: 1,
    pertes: 1,
    part3: 1,
    partCercle: 0,
    p3: 0,
    pMi: 0,
    pCercle: 0,
    concentration: 1.25,
    passes: 1,
    fatigueAtt: 1,
    fatigueDef: 1,
  };
  const tir3 = moyenne(attaquants.map((j) => j.attributs.tir3));
  const passe = moyenne(attaquants.map((j) => j.attributs.passe));
  // Rythme
  if (att.rythme === 'rapide') {
    e.duree *= 0.92;
    e.pertes *= 1.04;
    e.pCercle += 0.008;
    e.fatigueAtt *= 1.1;
  } else if (att.rythme === 'lent') {
    e.duree *= 1.08;
    e.pertes *= 0.98;
    e.pCercle -= 0.012; // moins de paniers faciles en transition
    e.fatigueAtt *= 0.92;
  }
  // Volume à 3 pts : plus de tirs, mais les moins bons shooteurs en prennent aussi.
  if (att.volume3 === 'eleve') {
    e.part3 *= 1.2;
    e.p3 += (tir3 - 74) * 0.0006 - 0.004;
  } else if (att.volume3 === 'faible') {
    e.part3 *= 0.8;
    e.p3 += 0.004;
  }
  // Système offensif
  const meneur = [...attaquants].sort((a, b) => b.attributs.passe + b.attributs.dribble - a.attributs.passe - a.attributs.dribble)[0];
  const grand = [...attaquants].filter((j) => j.poste === 'C' || j.poste === 'PF').sort((a, b) => b.attributs.finition - a.attributs.finition)[0];
  switch (att.attaque) {
    case 'isolation': {
      e.concentration = 1.42;
      e.passes *= 0.8;
      // Tirs plus contestés, sauf si la star est un vrai créateur balle en main.
      const star = [...attaquants].sort((a, b) => b.general - a.general)[0];
      const creation = star ? (star.attributs.dribble - 80) * 0.0008 : -0.01;
      e.pMi += creation - 0.006;
      e.p3 += creation - 0.008;
      e.pCercle += creation - 0.008;
      if (def.defense === 'switch') e.pMi += 0.012; // l'isolation punit les mauvais switchs
      break;
    }
    case 'pickandroll': {
      const qualite = meneur && grand ? (meneur.attributs.passe + grand.attributs.finition - 150) / 100 : -0.3;
      let bonus = 0.008 + qualite * 0.02;
      if (def.defense === 'switch') bonus *= 0.25;
      e.pCercle += bonus;
      e.pMi += bonus * 0.5;
      e.passes *= 1.08;
      break;
    }
    case 'motion':
      e.concentration = 1.05;
      e.passes *= 1.15;
      e.pertes *= 0.95;
      e.p3 += (passe - 62) * 0.0004;
      e.pMi += (passe - 62) * 0.0003;
      e.duree *= 1.03;
      break;
    case 'interieur':
      e.partCercle += 0.1;
      e.part3 *= 0.85;
      // Raquette encombrée : chaque tir au cercle est plus dur, sauf avec un vrai intérieur dominant.
      e.pCercle += (grand ? (grand.attributs.finition - 72) * 0.0008 : -0.01) - 0.03;
      e.pertes *= 1.03;
      if (def.defense === 'zone23') e.pCercle -= 0.02;
      break;
  }
  // Système défensif adverse
  const polyvalence = moyenne(defenseurs.map((j) => (j.attributs.defExt + j.attributs.defInt) / 2));
  switch (def.defense) {
    case 'zone23':
      e.pCercle -= 0.018;
      e.part3 *= 1.12;
      e.p3 += 0.012 + (tir3 - 74) * 0.0008; // de bons shooteurs punissent la zone, des mauvais pas
      e.pertes *= 1.02;
      break;
    case 'zone32':
      e.p3 -= 0.01;
      e.pMi += 0.02;
      e.pCercle += 0.006;
      break;
    case 'press':
      e.pertes *= 1.1;
      e.pCercle += 0.025;
      e.duree *= 0.96;
      e.fatigueDef *= 1.2;
      break;
    case 'switch':
      e.pCercle += (60 - polyvalence) * 0.0008;
      e.p3 += (60 - polyvalence) * 0.0005;
      break;
  }
  return e;
}

/** Minutes automatiques conseillées (pour l'écran de rotation). */
export function sommeMinutes(minutes: Record<string, number> | undefined): number {
  return Object.values(minutes ?? {}).reduce((a, b) => a + b, 0);
}
