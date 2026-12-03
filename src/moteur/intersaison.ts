// Intersaison : retraites, fins de contrat, prolongations et marché des agents libres.
// Les équipes de l'IA décident selon la valeur du joueur, son coût, leurs besoins et leur masse salariale.

import { masseSalariale, seuilsCap, valeurMarche, type Contrat } from './contrats';
import type { Aleatoire } from './rng';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export const AGENT_LIBRE = 'FA';

export type TypeTransaction = 'retraite' | 'prolongation' | 'signature' | 'depart' | 'draft' | 'trade' | 'coupe' | 'expansion';

export interface Transaction {
  saison: number;
  type: TypeTransaction;
  joueurId: string;
  nom: string;
  /** équipe concernée (nouvelle équipe pour une signature, ancienne pour un départ ou une retraite) */
  equipeId: string;
  salaire?: number;
  annees?: number;
  texte: string;
}

export interface Retraite {
  joueurId: string;
  nom: string;
  saison: number;
  age: number;
  equipeId: string;
  general: number;
}

const EFFECTIF_MIN = 13;
const EFFECTIF_MAX = 15;
/** Joueurs sous contrat standard (hors two-way). */
const sousContrat = (l: Joueur[]) => l.filter((j) => j.contrat?.type !== 'twoWay');

export function noter(ligue: Ligue, t: Omit<Transaction, 'saison'>) {
  ligue.transactions.push({ saison: ligue.saison, ...t });
}

/** Retraites : l'âge, le niveau et l'envie décident. Un vieux joueur encore très fort continue. */
export function retraites(ligue: Ligue, rng: Aleatoire, exclure: (j: Joueur) => boolean = () => false): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (exclure(j)) continue;
    let p = 0;
    if (j.age >= 41) p = 0.95;
    else if (j.age >= 38) p = j.general >= 82 ? 0.3 : 0.75;
    else if (j.age >= 35) p = j.general >= 80 ? 0.08 : j.general >= 72 ? 0.3 : 0.6;
    else if (j.age >= 32 && j.general < 66) p = 0.35;
    if (j.equipeId === AGENT_LIBRE) p = Math.min(1, p * 1.5 + (j.age >= 33 ? 0.2 : 0));
    if (p > 0 && rng.chance(p)) {
      ligue.retraites.push({ joueurId: j.id, nom: j.nom, saison: ligue.saison, age: j.age, equipeId: j.equipeId, general: j.general });
      noter(ligue, { type: 'retraite', joueurId: j.id, nom: j.nom, equipeId: j.equipeId, texte: `${j.nom} prend sa retraite à ${j.age} ans.` });
      delete ligue.joueurs[j.id];
    }
  }
}

/** Durée proposée selon l'âge : longue pour les jeunes, courte pour les vétérans. */
function dureeContrat(j: Joueur, rng: Aleatoire): number {
  if (j.age >= 34) return 1;
  if (j.age >= 31) return rng.entier(1, 2);
  if (j.age >= 27) return rng.entier(2, 4);
  return rng.entier(3, 5);
}

export function nouveauContrat(_j: Joueur, salaire: number, annees: number, saison: number): Contrat {
  const s = seuilsCap(saison);
  const type = salaire >= s.cap * 0.25 ? 'max' : salaire <= s.minimum * 1.05 ? 'minimum' : 'standard';
  return { salaire: Math.max(s.minimum, Math.round(salaire)), annees, type };
}

/**
 * Fins de contrat (appelée quand la nouvelle saison commence, contrats déjà décomptés) :
 * l'équipe prolonge si le joueur vaut son prix et qu'elle a besoin de lui ; sinon il devient agent libre.
 */
export function finsDeContrat(ligue: Ligue, rng: Aleatoire): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (!j.contrat || j.contrat.annees > 0 || j.equipeId === AGENT_LIBRE) continue;
    const equipe = j.equipeId;
    if (j.contrat.type === 'twoWay' && j.general >= 70) j.contrat = { ...j.contrat, type: 'standard' }; // devenu un vrai joueur NBA
    if (equipe === ligue.equipeJoueur && j.contrat.type !== 'twoWay') {
      // Ton joueur en fin de contrat : c'est toi qui décides pendant la free agency (avec ses Bird rights).
      noter(ligue, { type: 'depart', joueurId: j.id, nom: j.nom, equipeId: equipe, texte: `${j.nom} arrive en fin de contrat : tu peux le re-signer pendant la free agency.` });
      j.equipeId = AGENT_LIBRE;
      j.contrat = undefined;
      j.droitsBird = equipe;
      continue;
    }
    const effectif = Object.values(ligue.joueurs).filter((x) => x.equipeId === equipe);
    const rang = [...effectif].sort((a, b) => b.general - a.general).indexOf(j);
    const prix = valeurMarche(j, ligue.saison);
    if (j.contrat.type === 'twoWay') {
      // Two-way : gardé s'il est jeune et prometteur, sinon libéré.
      if (j.age <= 25 && j.potentiel >= 72 && rng.chance(0.6)) j.contrat = { salaire: seuilsCap(ligue.saison).twoWay, annees: 1, type: 'twoWay' };
      else liberer(ligue, j, `${j.nom} n'est pas conservé (contrat two-way terminé).`);
      continue;
    }
    // Les rookies de 1er tour sont presque toujours prolongés (agent libre restreint) s'ils sont bons.
    const rookieBon = j.contrat.type === 'rookie' && j.general >= 76;
    const masse = masseSalariale(effectif.filter((x) => x !== j));
    const seuils = seuilsCap(ligue.saison);
    let p = rang < 3 ? 0.92 : rang < 8 ? 0.7 : rang < 11 ? 0.4 : 0.15;
    if (rookieBon) p = 0.97;
    if (j.age >= 33) p *= 0.6;
    // Discipline financière : au-delà de la taxe, on ne garde que l'essentiel ; au-delà du 2e apron, presque rien.
    if (masse + prix > seuils.apron2) p *= rang < 2 ? 0.6 : 0.1;
    else if (masse + prix > seuils.taxe) p *= rang < 3 ? 0.9 : 0.45;
    if (rng.chance(p)) {
      const annees = dureeContrat(j, rng);
      j.contrat = nouveauContrat(j, prix * (0.9 + rng.suivant() * 0.2), annees, ligue.saison);
      noter(ligue, { type: 'prolongation', joueurId: j.id, nom: j.nom, equipeId: equipe, salaire: j.contrat.salaire, annees, texte: `${j.nom} prolonge avec son équipe.` });
    } else liberer(ligue, j, `${j.nom} quitte son équipe et devient agent libre.`);
  }
}

function liberer(ligue: Ligue, j: Joueur, texte: string) {
  noter(ligue, { type: 'depart', joueurId: j.id, nom: j.nom, equipeId: j.equipeId, texte });
  if (j.contrat?.type !== 'twoWay') j.droitsBird = j.equipeId;
  j.equipeId = AGENT_LIBRE;
  j.contrat = undefined;
}

/**
 * Marché des agents libres pour les équipes de l'IA (et pour la tienne tant que la négociation n'est pas
 * en place, si `inclureJoueur`) : chaque équipe complète son effectif avec le meilleur joueur qu'elle peut
 * s'offrir, en visant d'abord le poste où elle est la plus faible.
 */
export function marcheAgentsLibres(ligue: Ligue, rng: Aleatoire, inclureJoueur = true): void {
  const s = seuilsCap(ligue.saison);
  const libres = () => Object.values(ligue.joueurs).filter((j) => j.equipeId === AGENT_LIBRE);
  // Plusieurs tours : les meilleurs agents libres partent en premier.
  for (let tour = 0; tour < 12; tour++) {
    const equipes = [...ligue.equipes].sort(() => rng.suivant() - 0.5);
    let signe = false;
    for (const e of equipes) {
      const effectif = sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === e.id));
      const moi = e.id === ligue.equipeJoueur;
      // Ton équipe : ton staff ne complète l'effectif (au minimum) que s'il manque des joueurs.
      if (moi && (!inclureJoueur || effectif.length >= EFFECTIF_MIN)) continue;
      if (effectif.length >= EFFECTIF_MAX) continue;
      if (effectif.length >= EFFECTIF_MIN && rng.chance(0.6)) continue;
      const masse = masseSalariale(effectif);
      const espace = Math.max(0, s.cap - masse);
      // Au-dessus du cap : exception (mid-level) une fois, sinon minimum.
      const budget = moi ? s.minimum : espace > s.minimum ? espace : masse < s.apron1 ? s.cap * 0.087 : s.minimum;
      const besoin = posteFaible(effectif);
      const candidats = libres()
        .map((j) => ({ j, prix: valeurMarche(j, ligue.saison) }))
        .filter((c) => c.prix <= budget * 1.05 || c.prix <= s.minimum * 1.1)
        .sort((a, b) => b.j.general + (b.j.poste === besoin ? 2 : 0) - (a.j.general + (a.j.poste === besoin ? 2 : 0)));
      const choix = candidats[0];
      if (!choix) continue;
      const salaire = Math.min(choix.prix, Math.max(s.minimum, budget));
      const annees = dureeContrat(choix.j, rng);
      choix.j.equipeId = e.id;
      choix.j.contrat = nouveauContrat(choix.j, salaire, annees, ligue.saison);
      choix.j.moral = 65;
      noter(ligue, {
        type: 'signature',
        joueurId: choix.j.id,
        nom: choix.j.nom,
        equipeId: e.id,
        salaire: choix.j.contrat.salaire,
        annees,
        texte: `${choix.j.nom} signe ${annees} an${annees > 1 ? 's' : ''} chez les ${e.nom}.`,
      });
      signe = true;
    }
    if (!signe) break;
  }
}

export function posteFaible(effectif: Joueur[]): Joueur['poste'] {
  const postes: Joueur['poste'][] = ['PG', 'SG', 'SF', 'PF', 'C'];
  const score = (p: Joueur['poste']) =>
    effectif
      .filter((j) => j.poste === p)
      .map((j) => j.general)
      .sort((a, b) => b - a)
      .slice(0, 2)
      .reduce((a, b) => a + b, 0);
  return [...postes].sort((a, b) => score(a) - score(b))[0];
}

/** Décompte d'une saison sur tous les contrats, avec une petite hausse annuelle (+5 %). */
export function avancerContrats(ligue: Ligue, exclure: (j: Joueur) => boolean = () => false): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (!j.contrat || exclure(j)) continue;
    j.contrat.annees--;
    if (j.contrat.annees > 0 && j.contrat.type !== 'twoWay') j.contrat.salaire = Math.round(j.contrat.salaire * 1.05);
    if (j.contrat.annees > 0 && j.contrat.type === 'twoWay') j.contrat.salaire = seuilsCap(ligue.saison).twoWay;
  }
}

/** Agents libres trop justes pour la NBA : la plupart partent jouer ailleurs (Europe, G League, Chine…). */
export function departsEtranger(ligue: Ligue, rng: Aleatoire, exclure: (j: Joueur) => boolean = () => false): void {
  for (const j of Object.values(ligue.joueurs)) {
    if (j.equipeId !== AGENT_LIBRE || exclure(j)) continue;
    const p = j.general < 60 ? 0.85 : j.general < 64 ? 0.6 : j.general < 68 ? 0.25 : 0.05;
    if (rng.chance(p)) {
      noter(ligue, { type: 'depart', joueurId: j.id, nom: j.nom, equipeId: AGENT_LIBRE, texte: `${j.nom} quitte la NBA pour jouer à l'étranger.` });
      delete ligue.joueurs[j.id];
    }
  }
}

/**
 * Effectifs trop longs (plus de 15 contrats standard) : l'équipe coupe ses joueurs les moins utiles,
 * en protégeant les choix de 1er tour et les gros contrats.
 */
export function ajusterEffectifs(ligue: Ligue, sauf?: string): void {
  for (const e of ligue.equipes) {
    if (e.id === sauf) continue;
    const effectif = sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === e.id));
    if (effectif.length <= EFFECTIF_MAX) continue;
    const utilite = (j: Joueur) =>
      j.general + (j.age <= 23 ? (j.potentiel - j.general) * 0.5 : 0) + (j.contrat?.type === 'rookie' ? 4 : 0) + Math.min(6, (j.contrat?.salaire ?? 0) / 5e6);
    const coupes = [...effectif].sort((a, b) => utilite(a) - utilite(b)).slice(0, effectif.length - EFFECTIF_MAX);
    for (const j of coupes) {
      if (j.age <= 24 && j.potentiel >= 68 && sousTwoWay(ligue, e.id) < 3) {
        j.contrat = { salaire: seuilsCap(ligue.saison).twoWay, annees: 1, type: 'twoWay' };
        continue;
      }
      noter(ligue, { type: 'coupe', joueurId: j.id, nom: j.nom, equipeId: e.id, texte: `${j.nom} est coupé par les ${e.nom}.` });
      j.equipeId = AGENT_LIBRE;
      j.contrat = undefined;
    }
  }
}

function sousTwoWay(ligue: Ligue, equipeId: string): number {
  return Object.values(ligue.joueurs).filter((j) => j.equipeId === equipeId && j.contrat?.type === 'twoWay').length;
}

/** Chaque équipe complète ses 3 places two-way avec de jeunes agents libres prometteurs. */
export function completerTwoWay(ligue: Ligue): void {
  const s = seuilsCap(ligue.saison);
  const libres = Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === AGENT_LIBRE && j.age <= 24 && (j.experience ?? 0) <= 3)
    .sort((a, b) => b.general + b.potentiel - a.general - a.potentiel);
  for (const e of ligue.equipes) {
    let n = sousTwoWay(ligue, e.id);
    while (n < 3 && libres.length) {
      const j = libres.shift()!;
      j.equipeId = e.id;
      j.contrat = { salaire: s.twoWay, annees: 1, type: 'twoWay' };
      noter(ligue, { type: 'signature', joueurId: j.id, nom: j.nom, equipeId: e.id, salaire: s.twoWay, annees: 1, texte: `${j.nom} signe un contrat two-way chez les ${e.nom}.` });
      n++;
    }
  }
}

/**
 * Plancher salarial : une équipe sous la masse minimum paie la différence à ses joueurs
 * (comme en NBA, où l'écart est versé à l'effectif).
 */
export function respecterPlancher(ligue: Ligue): void {
  const s = seuilsCap(ligue.saison);
  for (const e of ligue.equipes) {
    const eff = sousContrat(Object.values(ligue.joueurs).filter((j) => j.equipeId === e.id && !!j.contrat));
    const masse = masseSalariale(eff);
    if (masse >= s.plancher || masse <= 0) continue;
    const facteur = s.plancher / masse;
    for (const j of eff) j.contrat!.salaire = Math.round((j.contrat!.salaire * facteur) / 10_000) * 10_000;
  }
}
