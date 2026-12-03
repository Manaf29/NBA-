// Vie perso du coach : salaire et primes de fin de saison, achats (maison, voitures),
// placements, et vacances. Le « bien-être » du coach (usé par les défaites, regonflé par
// les vacances et le confort de sa vie) module sa motivation, donc le moral du vestiaire.

import { publier } from './actualites';
import { Aleatoire, hacher } from './rng';
import { entrainement, type Intensite } from './entrainement';
import type { Ligue } from './saison';

export type CategorieBien = 'maison' | 'voiture';

export interface Bien {
  id: string;
  categorie: CategorieBien;
  nom: string;
  emoji: string;
  prix: number;
  /** confort : relève le niveau de bien-être vers lequel tu reviens */
  confort: number;
  /** image auprès des fans au moment de l'achat */
  popularite: number;
}

export const CATALOGUE: Bien[] = [
  { id: 'appartement', categorie: 'maison', nom: 'Appartement en centre-ville', emoji: '🏢', prix: 800_000, confort: 4, popularite: 0 },
  { id: 'villa', categorie: 'maison', nom: 'Villa avec piscine', emoji: '🏡', prix: 3_500_000, confort: 8, popularite: 1 },
  { id: 'manoir', categorie: 'maison', nom: 'Manoir sur les hauteurs', emoji: '🏰', prix: 12_000_000, confort: 12, popularite: 2 },
  { id: 'berline', categorie: 'voiture', nom: 'Berline confortable', emoji: '🚗', prix: 90_000, confort: 1, popularite: 0 },
  { id: 'sportive', categorie: 'voiture', nom: 'Voiture de sport', emoji: '🏎️', prix: 350_000, confort: 2, popularite: 1 },
  { id: 'collection', categorie: 'voiture', nom: 'Voiture de collection', emoji: '🚙', prix: 1_800_000, confort: 3, popularite: 2 },
];

export type TypePlacement = 'livret' | 'bourse' | 'restaurant' | 'startup';

export const PLACEMENTS: Record<TypePlacement, { nom: string; description: string; moyenne: number; ecart: number }> = {
  livret: { nom: 'Placement sans risque', description: '3 % par an, garanti.', moyenne: 0.03, ecart: 0 },
  bourse: { nom: 'Portefeuille en bourse', description: 'Environ 7 % par an, avec des hauts et des bas.', moyenne: 0.07, ecart: 0.12 },
  restaurant: { nom: 'Restaurant en ville', description: 'Environ 6 % par an ; les fans aiment te croiser (popularité +1 à l’ouverture).', moyenne: 0.06, ecart: 0.15 },
  startup: { nom: 'Start-up', description: 'Environ 12 % par an en moyenne, mais tu peux beaucoup perdre.', moyenne: 0.12, ecart: 0.4 },
};

export interface Placement {
  type: TypePlacement;
  montant: number;
  saison: number;
}

export interface LigneFinance {
  saison: number;
  libelle: string;
  montant: number;
}

export interface Vacances {
  debut: number;
  fin: number;
  saison: number;
  /** intensité d'entraînement demandée au staff */
  entrainement: Intensite;
  /** plan d'entraînement à remettre au retour */
  planAvant?: { intensite: Intensite; focus: string; delegue: boolean };
}

export interface ViePerso {
  argent: number;
  /** 0-100 */
  bienEtre: number;
  biens: string[];
  placements: Placement[];
  historique: LigneFinance[];
  vacances?: Vacances;
  /** saison des dernières vacances prises en cours de saison */
  vacancesPrises?: number;
}

const ARGENT_DEPART: Record<string, number> = { nba: 3_000_000, international: 1_500_000, assistant: 500_000, aucun: 200_000 };

export function viePerso(ligue: Ligue): ViePerso {
  return (ligue.viePerso ??= {
    argent: ARGENT_DEPART[ligue.coach?.passe ?? 'assistant'] ?? 500_000,
    bienEtre: 60,
    biens: [],
    placements: [],
    historique: [],
  });
}

function borne(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x));
}

/** Salaire annuel du coach selon sa réputation (de 1,5 à 10 M$ environ). */
export function salaireCoach(reputation: number): number {
  return Math.round((1_500_000 + reputation * 85_000) / 10_000) * 10_000;
}

export function confort(v: ViePerso): number {
  const max = (c: CategorieBien) => Math.max(0, ...CATALOGUE.filter((b) => b.categorie === c && v.biens.includes(b.id)).map((b) => b.confort));
  return max('maison') + max('voiture');
}

/** Niveau de bien-être vers lequel le coach revient naturellement. */
export function cibleBienEtre(v: ViePerso): number {
  return 55 + confort(v);
}

/** Effet du bien-être sur la motivation du coach (−5 à +5 points d'attribut). */
export function bonusBienEtre(ligue: Ligue): number {
  const b = ligue.viePerso?.bienEtre ?? 60;
  return Math.round((b - 55) / 9);
}

export function enVacances(ligue: Ligue): boolean {
  const v = ligue.viePerso?.vacances;
  return !!v && v.saison === ligue.saison && ligue.jour < v.fin;
}

/** Chaque jour de saison : le bien-être suit les résultats et revient doucement vers sa cible. */
export function journeeViePerso(ligue: Ligue, victoire: boolean | null): void {
  const v = viePerso(ligue);
  if (victoire === true) v.bienEtre += 0.3;
  if (victoire === false) v.bienEtre -= 0.5;
  v.bienEtre += (cibleBienEtre(v) - v.bienEtre) * (enVacances(ligue) ? 0.08 : 0.02);
  v.bienEtre = borne(v.bienEtre, 0, 100);
  // Retour de vacances : le plan d'entraînement d'avant est remis en place.
  // (appelé pendant la simulation du jour, avant que le compteur de jours n'avance)
  if (v.vacances && v.vacances.saison === ligue.saison && ligue.jour + 1 >= v.vacances.fin && v.vacances.planAvant) {
    if (ligue.entrainement) ligue.entrainement.plan = v.vacances.planAvant as typeof ligue.entrainement.plan;
    delete v.vacances.planAvant;
  }
}

export function acheter(ligue: Ligue, id: string): string | null {
  const v = viePerso(ligue);
  const b = CATALOGUE.find((x) => x.id === id);
  if (!b) return 'Bien inconnu.';
  if (v.biens.includes(id)) return 'Tu le possèdes déjà.';
  if (v.argent < b.prix) return 'Pas assez d’argent.';
  v.argent -= b.prix;
  v.biens.push(id);
  v.historique.push({ saison: ligue.saison, libelle: `Achat : ${b.nom}`, montant: -b.prix });
  ligue.coach.popularite = borne(ligue.coach.popularite + b.popularite, 0, 100);
  v.bienEtre = borne(v.bienEtre + 3, 0, 100);
  return null;
}

/** Revente à 70 % du prix d'achat. */
export function vendre(ligue: Ligue, id: string): string | null {
  const v = viePerso(ligue);
  const b = CATALOGUE.find((x) => x.id === id);
  if (!b || !v.biens.includes(id)) return 'Tu ne possèdes pas ce bien.';
  v.biens = v.biens.filter((x) => x !== id);
  const prix = Math.round(b.prix * 0.7);
  v.argent += prix;
  v.historique.push({ saison: ligue.saison, libelle: `Vente : ${b.nom}`, montant: prix });
  return null;
}

export function investir(ligue: Ligue, type: TypePlacement, montant: number): string | null {
  const v = viePerso(ligue);
  if (!(montant > 0)) return 'Montant invalide.';
  if (montant > v.argent) return 'Pas assez d’argent.';
  v.argent -= montant;
  const p = v.placements.find((x) => x.type === type);
  if (p) p.montant += montant;
  else {
    v.placements.push({ type, montant, saison: ligue.saison });
    if (type === 'restaurant') ligue.coach.popularite = borne(ligue.coach.popularite + 1, 0, 100);
  }
  v.historique.push({ saison: ligue.saison, libelle: `Placement : ${PLACEMENTS[type].nom}`, montant: -montant });
  return null;
}

export function retirer(ligue: Ligue, type: TypePlacement): string | null {
  const v = viePerso(ligue);
  const p = v.placements.find((x) => x.type === type);
  if (!p) return 'Aucun placement de ce type.';
  v.argent += p.montant;
  v.placements = v.placements.filter((x) => x !== p);
  v.historique.push({ saison: ligue.saison, libelle: `Retrait : ${PLACEMENTS[type].nom}`, montant: p.montant });
  return null;
}

/** Vacances en cours de saison (une fois par saison, 4 ou 7 jours) : ton staff dirige selon tes consignes. */
export function partirEnVacances(ligue: Ligue, jours: 4 | 7, entrainementConsigne: Intensite): string | null {
  const v = viePerso(ligue);
  if (ligue.phase !== 'saison') return 'Les vacances en cours de saison se prennent pendant la saison régulière.';
  if (v.vacancesPrises === ligue.saison) return 'Tu as déjà pris des vacances cette saison.';
  v.vacancesPrises = ligue.saison;
  const e = entrainement(ligue);
  v.vacances = { debut: ligue.jour, fin: ligue.jour + jours, saison: ligue.saison, entrainement: entrainementConsigne, planAvant: { ...e.plan } };
  e.plan = { ...e.plan, delegue: false, intensite: entrainementConsigne, focus: 'equilibre' };
  v.bienEtre = borne(v.bienEtre + 12, 0, 100);
  // Partir pendant une mauvaise série ne plaît pas au proprio.
  const rng = new Aleatoire(hacher(`vacances-${ligue.id}-${ligue.saison}`));
  const derniers = Object.values(ligue.resultats)
    .filter((r) => r.phase === 'saison' && (r.domicile === ligue.equipeJoueur || r.exterieur === ligue.equipeJoueur))
    .sort((a, b) => b.jour - a.jour)
    .slice(0, 5);
  const defaites = derniers.filter((r) => (r.scoreDom > r.scoreExt) !== (r.domicile === ligue.equipeJoueur)).length;
  if (defaites >= 4 && ligue.proprio) {
    ligue.proprio.confiance = borne(ligue.proprio.confiance - 3, 0, 100);
    publier(ligue, {
      type: 'rumeur',
      titre: `${ligue.coach.nom} en vacances en pleine crise`,
      texte: `Après ${defaites} défaites sur les 5 derniers matchs, le coach s’offre ${jours} jours de repos. ${rng.chance(0.5) ? 'Le proprio n’a pas apprécié.' : 'Les fans s’interrogent.'}`,
      equipes: [ligue.equipeJoueur],
      joueurs: [],
      importance: 2,
    });
  }
  return null;
}

/** Été : coupure, retour vers la cible de bien-être, rendement des placements. */
export function eteViePerso(ligue: Ligue): void {
  const v = viePerso(ligue);
  v.bienEtre = borne(Math.max(v.bienEtre, cibleBienEtre(v)) + 5, 0, 100);
  const rng = new Aleatoire(hacher(`placements-${ligue.id}-${ligue.saison}`));
  for (const p of v.placements) {
    const info = PLACEMENTS[p.type];
    const taux = Math.max(-0.6, info.moyenne + rng.normale(0, info.ecart));
    const gain = Math.round(p.montant * taux);
    p.montant = Math.max(0, p.montant + gain);
    v.historique.push({ saison: ligue.saison, libelle: `${info.nom} : ${taux >= 0 ? '+' : ''}${(taux * 100).toFixed(1).replace('.', ',')} %`, montant: gain });
  }
  v.placements = v.placements.filter((p) => p.montant > 0);
  if (v.historique.length > 200) v.historique.splice(0, v.historique.length - 200);
}

/** Fin de saison : salaire et primes (objectif, playoffs, titre, awards). */
export function paieFinDeSaison(ligue: Ligue, resultat: string): LigneFinance[] {
  const v = viePerso(ligue);
  const lignes: LigneFinance[] = [];
  const salaire = salaireCoach(ligue.coach.reputation);
  lignes.push({ saison: ligue.saison, libelle: 'Salaire de la saison', montant: salaire });
  const ev = ligue.proprio?.evaluations.find((e) => e.saison === ligue.saison);
  if (ev && ev.delta > 0) lignes.push({ saison: ligue.saison, libelle: 'Prime : objectif du proprio atteint', montant: Math.round(salaire * 0.15) });
  if (resultat !== 'Pas de playoffs' && resultat !== 'Éliminé au play-in') lignes.push({ saison: ligue.saison, libelle: 'Prime : qualification en playoffs', montant: 250_000 });
  if (resultat === 'Champion') lignes.push({ saison: ligue.saison, libelle: 'Prime : titre NBA', montant: 1_000_000 });
  for (const type of ['coach', 'gm'] as const) {
    const a = (ligue.awards ?? []).find((x) => x.saison === ligue.saison && x.type === type);
    if (a?.votes[0]?.equipeId === ligue.equipeJoueur)
      lignes.push({ saison: ligue.saison, libelle: `Prime : ${type === 'coach' ? 'Coach' : 'GM'} de l’année`, montant: 500_000 });
  }
  for (const l of lignes) v.argent += l.montant;
  v.historique.push(...lignes);
  return lignes;
}

/** Patrimoine total (argent, biens à leur valeur de revente, placements). */
export function patrimoine(v: ViePerso): number {
  const biens = v.biens.reduce((s, id) => s + Math.round((CATALOGUE.find((b) => b.id === id)?.prix ?? 0) * 0.7), 0);
  return v.argent + biens + v.placements.reduce((s, p) => s + p.montant, 0);
}
