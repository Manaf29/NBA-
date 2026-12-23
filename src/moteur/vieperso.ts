import { LIGUE } from './marque';
// Vie perso du coach : salaire et primes de fin de saison, achats (maison, voitures),
// placements, et vacances. Le « bien-être » du coach (usé par les défaites, regonflé par
// les vacances et le confort de sa vie) module sa motivation, donc le moral du vestiaire.

import { publier } from './actualites';
import { Aleatoire, hacher } from './rng';
import { entrainement, type Intensite } from './entrainement';
import type { Ligue } from './saison';

export type CategorieBien = 'maison' | 'voiture' | 'loisir';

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
  { id: 'penthouse', categorie: 'maison', nom: 'Penthouse avec vue sur la ville', emoji: '🌆', prix: 6_500_000, confort: 10, popularite: 1 },
  { id: 'chalet', categorie: 'loisir', nom: 'Chalet à la montagne', emoji: '🏔️', prix: 2_200_000, confort: 2, popularite: 0 },
  { id: 'montre', categorie: 'loisir', nom: 'Montre de luxe', emoji: '⌚', prix: 60_000, confort: 1, popularite: 0 },
  { id: 'art', categorie: 'loisir', nom: 'Œuvre d’art', emoji: '🖼️', prix: 500_000, confort: 1, popularite: 1 },
  { id: 'cave', categorie: 'loisir', nom: 'Cave à vin', emoji: '🍷', prix: 150_000, confort: 1, popularite: 0 },
  { id: 'bateau', categorie: 'loisir', nom: 'Bateau', emoji: '🛥️', prix: 2_500_000, confort: 2, popularite: 1 },
  { id: 'jet', categorie: 'loisir', nom: 'Jet privé', emoji: '🛩️', prix: 25_000_000, confort: 4, popularite: 1 },
];

/** Destinations de vacances : en cours de saison (quelques jours) ou l'été. */
export interface Destination {
  id: string;
  nom: string;
  emoji: string;
  /** prix pour une semaine */
  prix: number;
  /** bien-être en plus */
  bienEtre: number;
  popularite: number;
  description: string;
}

export const DESTINATIONS: Destination[] = [
  { id: 'maison', nom: 'À la maison, en famille', emoji: '🏠', prix: 0, bienEtre: 8, popularite: 0, description: 'Repos simple, gratuit.' },
  { id: 'miami', nom: 'Miami', emoji: '🌴', prix: 40_000, bienEtre: 11, popularite: 0, description: 'Soleil et plage, à quelques heures de vol.' },
  { id: 'cancun', nom: 'Cancún', emoji: '🏝️', prix: 30_000, bienEtre: 10, popularite: 0, description: 'Plages du Mexique.' },
  { id: 'paris', nom: 'Paris', emoji: '🗼', prix: 60_000, bienEtre: 12, popularite: 1, description: 'Gastronomie, musées et Fashion Week.' },
  { id: 'aspen', nom: 'Aspen', emoji: '⛷️', prix: 80_000, bienEtre: 12, popularite: 0, description: 'Ski et chalets de luxe (l’hiver).' },
  { id: 'hawai', nom: 'Hawaï', emoji: '🌺', prix: 90_000, bienEtre: 14, popularite: 0, description: 'Le grand dépaysement.' },
  { id: 'maldives', nom: 'Maldives', emoji: '🐠', prix: 200_000, bienEtre: 16, popularite: 0, description: 'Villa sur pilotis, déconnexion totale.' },
  { id: 'safari', nom: 'Safari en Afrique', emoji: '🦁', prix: 120_000, bienEtre: 14, popularite: 0, description: 'Kenya et Tanzanie.' },
  {
    id: 'camp',
    nom: 'Camp de basket humanitaire',
    emoji: '🤝',
    prix: 20_000,
    bienEtre: 9,
    popularite: 3,
    description: 'Tu entraînes des jeunes au Sénégal : les fans adorent.',
  },
];

/** Petits plaisirs : une fois par mois environ, un peu de bien-être. */
export const PLAISIRS = [
  { id: 'resto', nom: 'Dîner dans un restaurant étoilé', emoji: '🍽️', prix: 2_000, bienEtre: 3 },
  { id: 'concert', nom: 'Concert en loge', emoji: '🎤', prix: 10_000, bienEtre: 4 },
  { id: 'spa', nom: 'Journée au spa', emoji: '💆', prix: 3_000, bienEtre: 3 },
  { id: 'golf', nom: 'Partie de golf avec des amis', emoji: '⛳', prix: 1_500, bienEtre: 3 },
  { id: 'match', nom: 'Match d’un autre sport (football américain, baseball, hockey)', emoji: '🏈', prix: 5_000, bienEtre: 3 },
] as const;

export type TypePlacement = 'livret' | 'bourse' | 'restaurant' | 'startup';

export const PLACEMENTS: Record<TypePlacement, { nom: string; description: string; moyenne: number; ecart: number }> = {
  livret: { nom: 'Placement sans risque', description: '3 % par an, garanti.', moyenne: 0.03, ecart: 0 },
  bourse: { nom: 'Portefeuille en bourse', description: 'Environ 7 % par an, avec des hauts et des bas.', moyenne: 0.07, ecart: 0.12 },
  restaurant: {
    nom: 'Restaurant en ville',
    description: 'Environ 6 % par an ; les fans aiment te croiser (popularité +1 à l’ouverture).',
    moyenne: 0.06,
    ecart: 0.15,
  },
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
  /** saison (année) des dernières vacances d'été */
  vacancesEte?: number;
  /** destinations déjà visitées */
  voyages?: { saison: number; destination: string; ete: boolean }[];
  /** jour (saison×1000 + jour) du dernier petit plaisir */
  dernierPlaisir?: number;
  /** dons à la fondation */
  dons?: number;
  /** vie perso de commissaire (argent de départ déjà versé) */
  commissaire?: boolean;
}

const ARGENT_DEPART: Record<string, number> = { nba: 3_000_000, international: 1_500_000, assistant: 500_000, aucun: 200_000 };

const commissaire = (ligue: Ligue) => ligue.mode === 'commissaire';

export function viePerso(ligue: Ligue): ViePerso {
  const v = viePersoBrute(ligue);
  // Anciennes parties Commissaire : la vie perso avait été créée avec l'argent de départ d'un coach.
  if (commissaire(ligue) && !v.commissaire) {
    v.commissaire = true;
    if (!v.historique.length) v.argent = Math.max(v.argent, 8_000_000);
  }
  return v;
}

function viePersoBrute(ligue: Ligue): ViePerso {
  return (ligue.viePerso ??= {
    // Le commissaire arrive avec une longue carrière de dirigeant derrière lui.
    argent: commissaire(ligue) ? 8_000_000 : (ARGENT_DEPART[ligue.coach?.passe ?? 'assistant'] ?? 500_000),
    bienEtre: 60,
    biens: [],
    placements: [],
    historique: [],
  });
}

function borne(x: number, a: number, b: number) {
  return Math.max(a, Math.min(b, x));
}

/** Salaire annuel du commissaire : 10 M$, +1 M$ à chaque renouvellement de mandat. */
export function salaireCommissaire(ligue: Ligue): number {
  return 10_000_000 + (ligue.siege?.mandat.renouvellements ?? 0) * 1_000_000;
}

/** Salaire annuel affiché (coach/GM ou commissaire). */
export function salaireAnnuel(ligue: Ligue): number {
  return commissaire(ligue) ? salaireCommissaire(ligue) : (ligue.contratGM?.salaire ?? salaireCoach(ligue.coach.reputation));
}

/** Salaire annuel du coach selon sa réputation (de 1,5 à 10 M$ environ). */
export function salaireCoach(reputation: number): number {
  return Math.round((1_500_000 + reputation * 85_000) / 10_000) * 10_000;
}

export function confort(v: ViePerso): number {
  const max = (c: CategorieBien) => Math.max(0, ...CATALOGUE.filter((b) => b.categorie === c && v.biens.includes(b.id)).map((b) => b.confort));
  const loisirs = CATALOGUE.filter((b) => b.categorie === 'loisir' && v.biens.includes(b.id)).reduce((t, b) => t + b.confort, 0);
  return max('maison') + max('voiture') + Math.min(6, loisirs);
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
  if (commissaire(ligue) && ligue.siege) {
    // Le commissaire s'use avec les dossiers qui s'empilent et un Board mécontent.
    const ouverts = ligue.siege.dossiers.filter((d) => d.choix === undefined).length;
    v.bienEtre -= Math.max(0, ouverts - 2) * 0.12 + (ligue.siege.indicateurs.proprios < 45 ? 0.2 : 0);
  }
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
export function partirEnVacances(ligue: Ligue, jours: 4 | 7, entrainementConsigne: Intensite, destinationId = 'maison'): string | null {
  const v = viePerso(ligue);
  if (ligue.phase !== 'saison') return 'Les vacances en cours de saison se prennent pendant la saison régulière.';
  if (v.vacancesPrises === ligue.saison) return 'Tu as déjà pris des vacances cette saison.';
  const dest = DESTINATIONS.find((d) => d.id === destinationId) ?? DESTINATIONS[0];
  const cout = Math.round((dest.prix * jours) / 7);
  if (cout > v.argent) return 'Pas assez d’argent pour cette destination.';
  v.argent -= cout;
  if (cout) v.historique.push({ saison: ligue.saison, libelle: `Vacances : ${dest.nom}`, montant: -cout });
  v.bienEtre = borne(v.bienEtre + dest.bienEtre - 8, 0, 100);
  ligue.coach.popularite = borne(ligue.coach.popularite + dest.popularite, 0, 100);
  (v.voyages ??= []).push({ saison: ligue.saison, destination: dest.id, ete: false });
  v.vacancesPrises = ligue.saison;
  if (commissaire(ligue)) {
    // Ton chef de cabinet tient la maison : les dossiers en suspens seront tranchés selon les recommandations.
    v.vacances = { debut: ligue.jour, fin: ligue.jour + jours, saison: ligue.saison, entrainement: entrainementConsigne };
    v.bienEtre = borne(v.bienEtre + 12, 0, 100);
    const siege = ligue.siege;
    if (siege && siege.indicateurs.proprios < 45) {
      siege.indicateurs.proprios = Math.max(0, siege.indicateurs.proprios - 2);
      publier(ligue, {
        type: 'rumeur',
        titre: `${ligue.coach.nom} en vacances en pleine crise`,
        texte: `Le commissaire s’offre ${jours} jours de repos alors que les propriétaires grondent. Le Board n’a pas apprécié.`,
        equipes: [],
        joueurs: [],
        importance: 2,
      });
    }
    return null;
  }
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
  const defaites = derniers.filter((r) => r.scoreDom > r.scoreExt !== (r.domicile === ligue.equipeJoueur)).length;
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

/** Vacances d'été (une fois par été) : une vraie coupure, plus ou moins loin. */
export function vacancesEte(ligue: Ligue, destinationId: string): string | null {
  const v = viePerso(ligue);
  if (ligue.phase !== 'intersaison' && ligue.phase !== 'terminee') return 'Les vacances d’été se prennent après la saison.';
  const annee = ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison;
  if (v.vacancesEte === annee) return 'Tu es déjà parti cet été.';
  const dest = DESTINATIONS.find((d) => d.id === destinationId);
  if (!dest) return 'Destination inconnue.';
  const cout = dest.prix * 2;
  if (cout > v.argent) return 'Pas assez d’argent pour cette destination.';
  v.argent -= cout;
  if (cout) v.historique.push({ saison: ligue.saison, libelle: `Vacances d’été : ${dest.nom}`, montant: -cout });
  v.vacancesEte = annee;
  v.bienEtre = borne(v.bienEtre + dest.bienEtre, 0, 100);
  ligue.coach.popularite = borne(ligue.coach.popularite + dest.popularite, 0, 100);
  (v.voyages ??= []).push({ saison: ligue.saison, destination: dest.id, ete: true });
  return null;
}

/** Petit plaisir (au plus un tous les 20 jours). */
export function sOffrir(ligue: Ligue, id: string): string | null {
  const v = viePerso(ligue);
  const p = PLAISIRS.find((x) => x.id === id);
  if (!p) return 'Inconnu.';
  const maintenant = ligue.saison * 1000 + ligue.jour;
  if (v.dernierPlaisir !== undefined && maintenant - v.dernierPlaisir < 20) return 'Tu t’es déjà fait plaisir récemment : attends un peu.';
  if (p.prix > v.argent) return 'Pas assez d’argent.';
  v.argent -= p.prix;
  v.dernierPlaisir = maintenant;
  v.bienEtre = borne(v.bienEtre + p.bienEtre, 0, 100);
  v.historique.push({ saison: ligue.saison, libelle: `${p.nom}`, montant: -p.prix });
  return null;
}

/** Don à ta fondation : les fans apprécient (popularité, au plus +5 par saison). */
export function faireDon(ligue: Ligue, montant: number): string | null {
  const v = viePerso(ligue);
  if (!(montant >= 50_000)) return 'Don minimum : 0,05 M$.';
  if (montant > v.argent) return 'Pas assez d’argent.';
  v.argent -= montant;
  v.dons = (v.dons ?? 0) + montant;
  const deja = v.historique.filter((h) => h.saison === ligue.saison && h.libelle.startsWith('Don')).reduce((t, h) => t - h.montant, 0);
  const gainAvant = Math.min(5, Math.floor(deja / 250_000));
  const gainApres = Math.min(5, Math.floor((deja + montant) / 250_000));
  ligue.coach.popularite = borne(ligue.coach.popularite + gainApres - gainAvant, 0, 100);
  v.bienEtre = borne(v.bienEtre + 2, 0, 100);
  v.historique.push({ saison: ligue.saison, libelle: 'Don à ta fondation', montant: -montant });
  if (montant >= 1_000_000)
    publier(ligue, {
      type: 'evenement',
      titre: `${ligue.coach.nom} donne ${(montant / 1e6).toFixed(1).replace('.', ',')} M$`,
      texte: commissaire(ligue)
        ? `Le commissaire de la ${LIGUE} finance des terrains et des programmes pour les jeunes à travers sa fondation.`
        : `Le coach finance des terrains et des programmes pour les jeunes à travers sa fondation.`,
      equipes: commissaire(ligue) ? [] : [ligue.equipeJoueur],
      joueurs: [],
      importance: 1,
    });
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
  // Le salaire de ton contrat (anciennes parties sans contrat : selon ta réputation).
  const salaire = salaireAnnuel(ligue);
  lignes.push({ saison: ligue.saison, libelle: 'Salaire de la saison', montant: salaire });
  const ev = ligue.proprio?.evaluations.find((e) => e.saison === ligue.saison);
  if (ev && ev.delta > 0) lignes.push({ saison: ligue.saison, libelle: 'Prime : objectif du proprio atteint', montant: Math.round(salaire * 0.15) });
  if (resultat !== 'Pas de playoffs' && resultat !== 'Éliminé au play-in')
    lignes.push({ saison: ligue.saison, libelle: 'Prime : qualification en playoffs', montant: 250_000 });
  if (resultat === 'Champion') lignes.push({ saison: ligue.saison, libelle: `Prime : titre ${LIGUE}`, montant: 1_000_000 });
  for (const type of ['coach', 'gm'] as const) {
    const a = (ligue.awards ?? []).find((x) => x.saison === ligue.saison && x.type === type);
    if (a?.votes[0]?.equipeId === ligue.equipeJoueur)
      lignes.push({ saison: ligue.saison, libelle: `Prime : ${type === 'coach' ? 'Coach' : 'GM'} de l’année`, montant: 500_000 });
  }
  for (const l of lignes) v.argent += l.montant;
  v.historique.push(...lignes);
  return lignes;
}

/** Fin de saison du commissaire : salaire et prime selon la note du Board. */
export function paieCommissaire(ligue: Ligue, note: number): LigneFinance[] {
  const v = viePerso(ligue);
  const salaire = salaireCommissaire(ligue);
  const lignes: LigneFinance[] = [{ saison: ligue.saison, libelle: 'Salaire de commissaire', montant: salaire }];
  if (note >= 68) lignes.push({ saison: ligue.saison, libelle: 'Prime du Board : excellente saison', montant: Math.round(salaire * 0.25) });
  else if (note >= 56) lignes.push({ saison: ligue.saison, libelle: 'Prime du Board : bonne saison', montant: Math.round(salaire * 0.1) });
  for (const l of lignes) v.argent += l.montant;
  v.historique.push(...lignes);
  return lignes;
}

/** Patrimoine total (argent, biens à leur valeur de revente, placements). */
export function patrimoine(v: ViePerso): number {
  const biens = v.biens.reduce((s, id) => s + Math.round((CATALOGUE.find((b) => b.id === id)?.prix ?? 0) * 0.7), 0);
  return v.argent + biens + v.placements.reduce((s, p) => s + p.montant, 0);
}
