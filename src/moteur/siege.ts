import { LIGUE, LIGUE_DEV } from './marque';
// Mode Commissaire : le siège de la ligue (comme le vrai siège de la NBA à New York).
// Tu ne diriges aucune équipe : tu diriges la ligue. Tes directeurs de département t'apportent des dossiers
// (avec leur recommandation), mènent les missions que tu leur confies, agissent seuls au quotidien et te font
// des rapports. Ton chef de cabinet tient ton agenda et t'envoie le rapport de la semaine. Les propriétaires
// (le Board of Governors) te jugent chaque saison : à toi de garder leur confiance jusqu'au bout du mandat.

import { paieCommissaire } from './vieperso';
import { calendrierSiege, journeeCalendrier, type EtatCalendrier } from './calendrierSiege';
import { bonusMondialEtranger, etrangerDe, villeEtranger, type EtatEtranger } from './etranger';
import { publier } from './actualites';
import { jourAllStar, villeAllStar } from './allstar';
import { masseSalariale, seuilsCap } from './contrats';
import { notifier } from './notifications';
import { ORIGINES_INTER, ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import { dateDuJour, effectif, enPreparation, type Ligue } from './saison';
import { jourDeadline, forcesEquipes } from './trades';
import { classementLigue } from './classement';
import { proposerCommissaire, type CleRegle } from './commissaire';
import type { ResultatMatch } from './types';
import {
  enregistrerAudiences,
  finSaisonAudiences,
  lignesAudiencesSemaine,
  millions,
  moyenneNationale,
  semaineAudiences,
  type EtatAudiences,
} from './audiences';
import {
  appliquerActionTV,
  bonusMondialTV,
  finSaisonTV,
  alertesContratsTV,
  journeeTV,
  lignesDiffuseurs,
  offreNouveauLot,
  semaineTV,
  totalTV,
  tvDe,
  diffuseur as diffuseurTV,
  type ActionTV,
  type EtatTV,
} from './droitsTV';
import {
  appliquerActionExpansion,
  debutSaisonExpansion,
  eteExpansion,
  journeeExpansion,
  type ActionExpansion,
  type ProcessusExpansion,
} from './expansionSiege';
import {
  appliquerActionInter,
  bonusMondialLigues,
  CONFIG_INTER,
  classementInter,
  nomClub,
  semaineLiguesInter,
  type ActionInter,
  type IdLigueInter,
  type LigueInter,
} from './liguesInter';

// ---------------------------------------------------------------------------------------------------------
// Départements et directeurs
// ---------------------------------------------------------------------------------------------------------

export type Departement = 'cabinet' | 'operations' | 'arbitrage' | 'finances' | 'medias' | 'evenements' | 'international' | 'juridique' | 'communication';

export const DEPARTEMENTS: Record<Departement, { nom: string; icone: string; poste: string; role: string }> = {
  cabinet: {
    nom: 'Cabinet du commissaire',
    icone: '🗂️',
    poste: 'Chef de cabinet',
    role: 'Ton bras droit : agenda, rapport de la semaine, coordination des départements.',
  },
  operations: {
    nom: 'Opérations basket',
    icone: '🏀',
    poste: 'Vice-président des opérations basket',
    role: 'Règles du jeu, discipline, tanking, santé des joueurs.',
  },
  arbitrage: {
    nom: 'Arbitrage',
    icone: '🦓',
    poste: 'Directeur de l’arbitrage',
    role: 'Les 70 arbitres, leur formation, les rapports des 2 dernières minutes.',
  },
  finances: { nom: 'Finances', icone: '💰', poste: 'Directeur financier', role: 'Revenus de la ligue, cap, taxe de luxe, partage des revenus.' },
  medias: { nom: 'Médias et droits TV', icone: '📺', poste: 'Directeur des médias', role: 'Diffuseurs, streaming, audiences.' },
  evenements: {
    nom: 'Calendrier et événements',
    icone: '🗓️',
    poste: 'Directeur du calendrier et des événements',
    role: 'Construit le calendrier, les affiches de Noël, l’All-Star, la draft.',
  },
  international: { nom: 'International', icone: '🌍', poste: 'Directeur de l’international', role: 'Matchs à l’étranger, Afrique, Europe.' },
  juridique: {
    nom: 'Juridique et syndicat',
    icone: '⚖️',
    poste: 'Directeur juridique',
    role: 'Négociations avec le syndicat des joueurs (NBPA), litiges, votes des propriétaires.',
  },
  communication: { nom: 'Communication', icone: '📣', poste: 'Directeur de la communication', role: `Image de la ligue, réseaux sociaux, ${LIGUE} Cares.` },
};

export const ORDRE_DEPARTEMENTS = Object.keys(DEPARTEMENTS) as Departement[];

export type Personnalite = 'prudent' | 'audacieux' | 'diplomate' | 'franc' | 'innovant';
export const LIBELLE_PERSONNALITE: Record<Personnalite, { nom: string; description: string }> = {
  prudent: { nom: 'Prudent', description: 'Évite les risques, préfère les petits pas.' },
  audacieux: { nom: 'Audacieux', description: 'Vise les gros coups, quitte à prendre des risques.' },
  diplomate: { nom: 'Diplomate', description: 'Ménage les propriétaires et les joueurs.' },
  franc: { nom: 'Franc', description: 'Dit les choses en face, tient à l’image et à l’équité.' },
  innovant: { nom: 'Innovant', description: 'Pense audiences, international, nouvelles idées.' },
};

const PARCOURS: Record<Departement, string[]> = {
  cabinet: ['ancien directeur de cabinet au Congrès', 'ancienne avocate d’affaires', 'ancien chef de cabinet d’un gouverneur', 'ex-cadre de la ligue féminine'],
  operations: ['ancien GM', `ancien joueur ${LIGUE} (12 saisons)`, 'ancien coach assistant', 'ex-directeur du basket d’une franchise'],
  arbitrage: [`ancien arbitre ${LIGUE} (1 200 matchs)`, 'ancienne arbitre internationale', 'ex-superviseur des arbitres universitaires', 'ancien arbitre des Finales'],
  finances: ['ancien banquier d’affaires', 'ex-directeur financier d’une franchise', 'ancienne associée d’un cabinet d’audit', 'ex-trader'],
  medias: ['ancien dirigeant d’une chaîne sportive', 'ex-cadre d’une plateforme de streaming', 'ancien producteur TV', 'ancienne journaliste vedette'],
  evenements: ['ancien organisateur de grands événements', 'ex-directeur d’une salle', 'ancienne responsable d’une grande finale de football américain', 'ex-logisticien de la fédération internationale'],
  international: ['ancien dirigeant de la fédération internationale', 'ex-patron de la ligue africaine', 'ancien GM en ligue européenne', 'ancienne diplomate'],
  juridique: ['ancien avocat du syndicat des joueurs', 'ancienne juge fédérale', 'ex-avocat d’une franchise', 'professeur de droit du sport'],
  communication: ['ancienne porte-parole de la Maison-Blanche', 'ex-directeur de la com’ d’une marque', 'ancien journaliste', 'ex-agent de joueurs'],
};

export interface MissionEnCours {
  id: string;
  debut: number;
  fin: number;
}

export interface Directeur {
  id: string;
  nom: string;
  age: number;
  dep: Departement;
  /** 30 à 95 : qualité de ses conseils, de son travail au quotidien et de ses missions */
  competence: number;
  /** 0 à 100 : trop bas, il démissionne */
  moral: number;
  /** salaire annuel, en M$ */
  salaire: number;
  personnalite: Personnalite;
  parcours: string;
  depuis: number;
  /** dernière saison du contrat */
  finContrat: number;
  mission?: MissionEnCours;
  /** recommandations suivies / ignorées */
  suivies?: number;
  ignorees?: number;
  /** intérim (poste vacant tenu par le cabinet) */
  interim?: boolean;
}

// ---------------------------------------------------------------------------------------------------------
// Indicateurs
// ---------------------------------------------------------------------------------------------------------

export type Indicateur = 'audience' | 'proprios' | 'joueurs' | 'image' | 'arbitrage' | 'mondial';
export const INDICATEURS: Record<Indicateur, { nom: string; icone: string; aide: string }> = {
  audience: { nom: 'Audiences', icone: '📺', aide: 'L’intérêt du public américain : téléspectateurs, affiches, suspense. Monte avec de bonnes audiences.' },
  proprios: {
    nom: 'Propriétaires',
    icone: '🎩',
    aide: 'La satisfaction des 30 propriétaires (le Board) : surtout les revenus. Ce sont eux qui te gardent ou te renvoient.',
  },
  joueurs: { nom: 'Joueurs (NBPA)', icone: '✊', aide: 'La satisfaction du syndicat des joueurs (NBPA) envers toi. Trop bas : grève, lock-out.' },
  image: { nom: 'Image', icone: '✨', aide: 'La réputation de la ligue dans l’opinion : équité, scandales, engagement.' },
  arbitrage: { nom: 'Arbitrage', icone: '🦓', aide: 'La confiance des équipes et du public dans les arbitres.' },
  mondial: { nom: 'Popularité mondiale', icone: '🌍', aide: `La popularité de la ${LIGUE} hors des États-Unis : Europe, Afrique, Asie.` },
};
export const ORDRE_INDICATEURS = Object.keys(INDICATEURS) as Indicateur[];

/** Qui fait bouger quel indicateur au quotidien. */
const DEP_INDICATEUR: Record<Indicateur, Departement> = {
  audience: 'medias',
  proprios: 'finances',
  joueurs: 'juridique',
  image: 'communication',
  arbitrage: 'arbitrage',
  mondial: 'international',
};

// ---------------------------------------------------------------------------------------------------------
// Dossiers, agenda, rapports
// ---------------------------------------------------------------------------------------------------------

export type ActionDossier =
  | { type: 'suspension'; joueurId: string; matchs: number }
  | { type: 'blessures'; facteur: number }
  | { type: 'noel'; affiches: [string, string][] }
  | { type: 'allstar'; saison: number; equipeId: string }
  | { type: 'proposition'; cle: CleRegle; valeur: string }
  | { type: 'projet'; projet: 'europe' | 'afrique' | 'streaming'; etat: string }
  | { type: 'global'; ville: string; equipes: [string, string] }
  | { type: 'tv'; tv: ActionTV }
  | { type: 'expansion'; ex: ActionExpansion }
  | { type: 'inter'; inter: ActionInter }
  | { type: 'prolongerDirection'; qui: 'tous' | 'satisfaits' };

export interface OptionDossier {
  libelle: string;
  detail?: string;
  effets: Partial<Record<Indicateur, number>>;
  /** M$ par an de revenus pour la ligue */
  revenus?: number;
  /** M$ par an plus tard (nouveau contrat TV…) : sert à l'estimation, pas versé tout de suite */
  revenusFuturs?: number;
  /** M$ pris sur le budget du siège */
  cout?: number;
  actions?: ActionDossier[];
}

export interface Dossier {
  id: string;
  dep: Departement;
  titre: string;
  texte: string;
  cree: number;
  echeance: number;
  options: OptionDossier[];
  recommandation: number;
  /** avis du directeur, avec ses mots */
  avis: string;
  choix?: number;
  /** décidé par le cabinet faute de décision */
  auto?: boolean;
  /** décidé le */
  decide?: number;
  equipes?: string[];
  joueurs?: string[];
  /** compte rendu une fois tranché */
  bilan?: string;
}

export interface EvenementAgenda {
  id: string;
  quand: number;
  titre: string;
  texte: string;
  icone: string;
  dep?: Departement;
  fait?: boolean;
}

export interface Rapport {
  id: string;
  quand: number;
  titre: string;
  auteur: string;
  sections: { titre: string; lignes: string[] }[];
}

export interface Mandat {
  debut: number;
  fin: number;
  /** limogé par le Board : la partie continue en spectateur */
  limoge?: boolean;
  renouvellements: number;
  /** évaluations du Board, saison par saison */
  evaluations: { saison: number; note: number; verdict: string }[];
}

export interface Siege {
  version: 1;
  directeurs: Directeur[];
  /** candidats à chaque poste (renouvelés chaque été) */
  candidats: Directeur[];
  indicateurs: Record<Indicateur, number>;
  /** revenus annuels de la ligue, en M$ */
  revenus: number;
  /** budget annuel de fonctionnement du siège (salaires des directeurs + missions), en M$ */
  budget: number;
  /** dépensé cette saison (missions, aides) */
  depenses: number;
  /** revenus au coup d'envoi (pour mesurer la croissance de la saison) */
  revenusDebut?: number;
  dossiers: Dossier[];
  agenda: EvenementAgenda[];
  rapports: Rapport[];
  mandat: Mandat;
  /** facteur de risque de blessure de toute la ligue (politique de santé) */
  facteurBlessures?: number;
  /** grands projets (pour les étapes suivantes : NBA Europe, Afrique…) */
  projets: Partial<Record<'europe' | 'afrique' | 'streaming', string>>;
  /** courbe des indicateurs, une valeur par semaine */
  historique: { quand: number; valeurs: Record<Indicateur, number>; revenus: number }[];
  /** affiches de Noël retenues */
  noel?: { saison: number; affiches: [string, string][] };
  /** contrats des directeurs ramenés à la fin de la saison (migration) */
  contratsCourts?: boolean;
  /** calendrier de la saison (proposé par le directeur, validé par toi) */
  calendrierSaison?: EtatCalendrier;
  /** matchs à l'étranger de la saison */
  etranger?: EtatEtranger;
  /** match délocalisé de la saison (ancien système) */
  globalGame?: { saison: number; ville: string; equipes: [string, string] };
  /** dernière phase vue (pour repérer les changements) */
  dernierePhase?: string;
  /** dernier rapport hebdomadaire */
  dernierRapport?: number;
  /** dernière action autonome de chaque département */
  actionsSemaine?: string[];
  /** dossiers déjà ouverts cette saison (pour ne pas les répéter) */
  vus: string[];
  /** saison en cours pour `vus` */
  saisonVus?: number;
  /** popularité des équipes et audiences TV */
  audiences?: EtatAudiences;
  /** contrats de droits TV */
  tv?: EtatTV;
  /** expansion pilotée (Seattle, Las Vegas) */
  expansionProc?: ProcessusExpansion;
  /** NBA Europe, NBA Africa League */
  ligues?: Partial<Record<IdLigueInter, LigueInter>>;
}

// ---------------------------------------------------------------------------------------------------------
// Le temps du siège : un jour absolu (jours depuis le 1er janvier 2026), valable toute l'année.
// ---------------------------------------------------------------------------------------------------------

const ORIGINE = Date.UTC(2026, 0, 1);
const versInstant = (d: Date) => Math.floor((d.getTime() - ORIGINE) / 864e5);
const date = (annee: number, mois: number, jour: number) => versInstant(new Date(Date.UTC(annee, mois - 1, jour)));

export function instant(ligue: Ligue): number {
  if (ligue.phase === 'intersaison') return date(ligue.saison - 1, 7, 1) + Math.max(0, (ligue.freeAgency?.jour ?? 1) - 1);
  if (ligue.phase === 'terminee') return date(ligue.saison, 6, 22);
  if (enPreparation(ligue)) return date(ligue.saison - 1, 10, 1);
  return versInstant(dateDuJour(ligue, ligue.jour));
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function libelleInstant(q: number, annee = true): string {
  const d = new Date(ORIGINE + q * 864e5);
  return `${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}${annee ? ` ${d.getUTCFullYear()}` : ''}`;
}

/** Échéance lisible : « aujourd'hui », « dans 5 jours », « en retard ». */
export function delai(ligue: Ligue, q: number): string {
  const n = q - instant(ligue);
  if (n < 0) return 'en retard';
  if (n === 0) return 'aujourd’hui';
  if (n === 1) return 'demain';
  return `dans ${n} jours`;
}

// ---------------------------------------------------------------------------------------------------------
// Création
// ---------------------------------------------------------------------------------------------------------

const rngDe = (ligue: Ligue, sel: string) => new Aleatoire((hacher(`siege-${sel}`) ^ ligue.graine) >>> 0);

function nomAuHasard(rng: Aleatoire): string {
  const o = rng.chance(0.75) ? ORIGINES_US : ORIGINES_INTER[rng.entier(0, ORIGINES_INTER.length - 1)];
  return `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
}

const salairePour = (competence: number) => Math.round((0.5 + Math.max(0, competence - 40) ** 1.6 / 260) * 10) / 10;

function creerDirecteur(rng: Aleatoire, dep: Departement, saison: number, niveau: [number, number]): Directeur {
  const competence = Math.round(Math.max(30, Math.min(95, rng.entre(niveau[0], niveau[1]))));
  const perso = Object.keys(LIBELLE_PERSONNALITE) as Personnalite[];
  return {
    id: `dir-${saison}-${dep}-${rng.entier(0, 999999)}`,
    nom: nomAuHasard(rng),
    age: rng.entier(36, 66),
    dep,
    competence,
    moral: rng.entier(60, 80),
    salaire: Math.round(salairePour(competence) * rng.entre(0.9, 1.1) * 10) / 10,
    personnalite: perso[rng.entier(0, perso.length - 1)],
    parcours: PARCOURS[dep][rng.entier(0, PARCOURS[dep].length - 1)],
    depuis: saison,
    // Contrats d'un an à l'arrivée du commissaire : il garde la main sur son équipe dès le premier été.
    finContrat: saison,
  };
}

function genererCandidats(ligue: Ligue, siege: Siege): void {
  const rng = rngDe(ligue, `candidats-${ligue.saison}`);
  siege.candidats = ORDRE_DEPARTEMENTS.flatMap((dep) => [
    creerDirecteur(rng, dep, ligue.saison, [45, 62]),
    creerDirecteur(rng, dep, ligue.saison, [58, 74]),
    creerDirecteur(rng, dep, ligue.saison, [70, 88]),
  ]);
  // Les meilleurs coûtent plus cher : ils savent ce qu'ils valent.
  for (const c of siege.candidats) c.salaire = Math.round(c.salaire * (1 + Math.max(0, c.competence - 70) / 60) * 10) / 10;
}

export function creerSiege(ligue: Ligue): Siege {
  const rng = rngDe(ligue, 'creation');
  const directeurs = ORDRE_DEPARTEMENTS.map((dep) => creerDirecteur(rng, dep, ligue.saison, dep === 'cabinet' ? [68, 78] : [55, 76]));
  const siege: Siege = {
    version: 1,
    directeurs,
    candidats: [],
    indicateurs: { audience: 52, proprios: 62, joueurs: 58, image: 60, arbitrage: 52, mondial: 64 },
    revenus: 12_400,
    budget: 50,
    depenses: 0,
    dossiers: [],
    agenda: [],
    rapports: [],
    mandat: { debut: ligue.saison, fin: ligue.saison + 4, renouvellements: 0, evaluations: [] },
    projets: {},
    historique: [],
    vus: [],
    saisonVus: ligue.saison,
  };
  genererCandidats(ligue, siege);
  return siege;
}

export function siegeDe(ligue: Ligue): Siege {
  const siege = (ligue.siege ??= creerSiege(ligue));
  // Anciennes parties : les contrats des directeurs (jusqu'en 2029-2030) sont ramenés à la fin de la saison en cours.
  if (!siege.contratsCourts) {
    siege.contratsCourts = true;
    for (const d of siege.directeurs) if (!d.interim) d.finContrat = Math.min(d.finContrat, ligue.saison);
  }
  // Budget du siège porté à 50 M$ (anciennes parties à 45 M$).
  if (siege.budget < 50) siege.budget = 50;
  return siege;
}

export const directeurDe = (siege: Siege, dep: Departement): Directeur => siege.directeurs.find((d) => d.dep === dep)!;

/** Compétence effective d'un département (un poste vacant est tenu par intérim, en moins bien). */
const competenceDe = (siege: Siege, dep: Departement) => {
  const d = directeurDe(siege, dep);
  return d.interim ? 42 : d.competence;
};

export const masseSalarialeSiege = (siege: Siege) => siege.directeurs.reduce((s, d) => s + (d.interim ? 0 : d.salaire), 0);

// ---------------------------------------------------------------------------------------------------------
// Recommandation d'un directeur
// ---------------------------------------------------------------------------------------------------------

const POIDS: Record<Indicateur, number> = { audience: 1, proprios: 1.25, joueurs: 0.9, image: 1, arbitrage: 0.7, mondial: 0.8 };

/** Valeur « vraie » d'une option pour la ligue (ce qu'un directeur parfait conseillerait). */
export function valeurOption(o: OptionDossier): number {
  let v = 0;
  for (const k of ORDRE_INDICATEURS) v += (o.effets[k] ?? 0) * POIDS[k];
  return v + ((o.revenus ?? 0) + (o.revenusFuturs ?? 0) * 0.8) / 60 - (o.cout ?? 0) / 8;
}

function biais(p: Personnalite, o: OptionDossier): number {
  const e = o.effets;
  const negatif = ORDRE_INDICATEURS.reduce((s, k) => s + Math.min(0, e[k] ?? 0), 0);
  const total = ORDRE_INDICATEURS.reduce((s, k) => s + Math.abs(e[k] ?? 0), 0);
  switch (p) {
    case 'prudent':
      return negatif * 0.4;
    case 'audacieux':
      return total * 0.12 + ((o.revenus ?? 0) + (o.revenusFuturs ?? 0)) / 150;
    case 'diplomate':
      return ((e.proprios ?? 0) + (e.joueurs ?? 0)) * 0.3;
    case 'franc':
      return ((e.image ?? 0) + (e.arbitrage ?? 0)) * 0.3;
    case 'innovant':
      return ((e.audience ?? 0) + (e.mondial ?? 0)) * 0.3 + ((o.revenus ?? 0) + (o.revenusFuturs ?? 0)) / 200;
  }
}

const PHRASES: Record<Personnalite, string[]> = {
  prudent: ['On ne prend pas de risque inutile.', 'Restons mesurés, on ne gagne rien à brusquer les choses.', 'C’est l’option la plus sûre.'],
  audacieux: ['Il faut frapper fort.', 'Les grands commissaires prennent des risques.', 'C’est le moment d’oser.'],
  diplomate: ['Les propriétaires et les joueurs l’accepteront.', 'Ça ménage tout le monde.', 'Gardons le Board avec nous.'],
  franc: ['C’est la chose juste à faire, point.', 'L’équité d’abord, l’image suivra.', 'Je préfère vous le dire franchement.'],
  innovant: ['Pensez aux audiences et au public mondial.', `C’est l’option qui fait parler de la ${LIGUE}.`, 'Regardons vers l’avenir.'],
};

function recommander(rng: Aleatoire, d: Directeur, options: OptionDossier[], competence: number): number {
  const bruit = (100 - competence) / 14;
  let meilleur = 0;
  let max = -Infinity;
  options.forEach((o, i) => {
    const v = valeurOption(o) + biais(d.personnalite, o) + rng.normale(0, bruit);
    if (v > max) {
      max = v;
      meilleur = i;
    }
  });
  return meilleur;
}

/** Ouvre un dossier : le directeur du département l'apporte avec sa recommandation. */
export function ouvrirDossier(
  ligue: Ligue,
  siege: Siege,
  d: Omit<Dossier, 'id' | 'cree' | 'recommandation' | 'avis'> & { cle: string },
  rng: Aleatoire,
): Dossier | null {
  if (siege.vus.includes(d.cle)) return null;
  siege.vus.push(d.cle);
  const dir = directeurDe(siege, d.dep);
  const comp = competenceDe(siege, d.dep);
  const recommandation = recommander(rng, dir, d.options, comp);
  const phrases = PHRASES[dir.personnalite];
  const avis = dir.interim
    ? `Poste vacant : le cabinet assure l’intérim et recommande « ${d.options[recommandation].libelle} », sans grande conviction.`
    : `« Je recommande : ${d.options[recommandation].libelle}. ${phrases[rng.entier(0, phrases.length - 1)]} »`;
  const { cle, ...reste } = d;
  const dossier: Dossier = { ...reste, id: `${cle}-${instant(ligue)}`, cree: instant(ligue), recommandation, avis };
  siege.dossiers.push(dossier);
  if (siege.dossiers.length > 160) siege.dossiers.splice(0, siege.dossiers.length - 160);
  notifier(ligue, {
    cat: 'siege',
    titre: `${DEPARTEMENTS[d.dep].icone} Dossier : ${d.titre}`,
    texte: `${dir.interim ? 'Le cabinet' : dir.nom} (${DEPARTEMENTS[d.dep].nom}) t’apporte un dossier à trancher ${delai(ligue, d.echeance)}.`,
    page: 'dossiers',
    pageId: dossier.id,
  });
  return dossier;
}

export const dossiersOuverts = (ligue: Ligue) => (ligue.siege?.dossiers ?? []).filter((d) => d.choix === undefined);

// ---------------------------------------------------------------------------------------------------------
// Décider
// ---------------------------------------------------------------------------------------------------------

const borne = (x: number) => Math.max(0, Math.min(100, x));
const nomEq = (ligue: Ligue, id: string) => {
  const e = ligue.equipes.find((x) => x.id === id);
  return e ? `${e.ville} ${e.nom}` : id;
};

function appliquerEffets(siege: Siege, o: OptionDossier, rng: Aleatoire, facteur = 1) {
  for (const k of ORDRE_INDICATEURS) {
    const e = o.effets[k];
    if (e) siege.indicateurs[k] = borne(siege.indicateurs[k] + e * facteur * rng.entre(0.75, 1.25));
  }
  if (o.revenus) siege.revenus = Math.round(siege.revenus + o.revenus * rng.entre(0.85, 1.15));
  if (o.cout) siege.depenses += o.cout;
}

function appliquerAction(ligue: Ligue, siege: Siege, a: ActionDossier): string {
  switch (a.type) {
    case 'suspension': {
      const j = ligue.joueurs[a.joueurId];
      if (!j) return '';
      const jours = a.matchs * 2;
      j.blessure = { nom: `Suspension (${a.matchs} match${a.matchs > 1 ? 's' : ''})`, joursRestants: Math.max(j.blessure?.joursRestants ?? 0, jours) };
      publier(ligue, {
        type: 'evenement',
        titre: `${j.nom} suspendu ${a.matchs} match${a.matchs > 1 ? 's' : ''} par la ligue`,
        texte: `Le bureau du commissaire a tranché : ${j.nom} (${nomEq(ligue, j.equipeId)}) manquera ${a.matchs} match${a.matchs > 1 ? 's' : ''}.`,
        equipes: [j.equipeId],
        joueurs: [j.id],
        importance: 2,
      });
      return `${j.nom} suspendu ${a.matchs} match${a.matchs > 1 ? 's' : ''}.`;
    }
    case 'blessures':
      siege.facteurBlessures = Math.max(0.8, Math.min(1.1, (siege.facteurBlessures ?? 1) * a.facteur));
      return a.facteur < 1 ? 'Nouvelle politique de santé : moins de blessures attendues.' : '';
    case 'noel':
      siege.noel = { saison: ligue.saison, affiches: a.affiches };
      return `Affiches de Noël : ${programmerAffiches(ligue, a.affiches)} programmée(s) le 25 décembre.`;
    case 'allstar': {
      const hotes = (ligue.hotesAllStar ??= {});
      hotes[a.saison] = a.equipeId;
      return `All-Star Game ${a.saison} attribué à ${ligue.equipes.find((e) => e.id === a.equipeId)?.ville}.`;
    }
    case 'proposition': {
      const err = proposerCommissaire(ligue, a.cle, a.valeur);
      return err ? '' : 'La proposition sera mise au vote à la réunion des propriétaires de l’été.';
    }
    case 'projet':
      siege.projets[a.projet] = a.etat;
      return '';
    case 'prolongerDirection': {
      const faits: string[] = [];
      for (const d of siege.directeurs) {
        if (d.interim || d.finContrat > ligue.saison) continue;
        if (a.qui === 'satisfaits' && d.moral < 55) continue;
        if (prolongerDirecteur(ligue, d.id) === null) faits.push(d.nom);
      }
      return faits.length ? `Prolongés pour deux ans : ${faits.join(', ')}.` : 'Personne n’a été prolongé.';
    }
    case 'global':
      siege.globalGame = { saison: ligue.saison, ville: a.ville, equipes: a.equipes };
      return `${nomEq(ligue, a.equipes[0])} et ${nomEq(ligue, a.equipes[1])} joueront à ${a.ville}.`;
    case 'tv':
      return appliquerActionTV(ligue, siege, a.tv);
    case 'expansion':
      return appliquerActionExpansion(ligue, siege, a.ex);
    case 'inter':
      return appliquerActionInter(ligue, siege, a.inter);
  }
}

/** Tu tranches un dossier. */
export function deciderDossier(ligue: Ligue, dossierId: string, choix: number, auto = false): string | null {
  const siege = siegeDe(ligue);
  const d = siege.dossiers.find((x) => x.id === dossierId);
  if (!d || d.choix !== undefined || !d.options[choix]) return null;
  const rng = rngDe(ligue, `decision-${d.id}`);
  d.choix = choix;
  d.auto = auto;
  d.decide = instant(ligue);
  const o = d.options[choix];
  appliquerEffets(siege, o, rng);
  const textes = (o.actions ?? []).map((a) => appliquerAction(ligue, siege, a)).filter(Boolean);
  // Le directeur apprécie qu'on suive son avis (et le vit mal quand on l'ignore).
  const dir = directeurDe(siege, d.dep);
  if (!dir.interim && !auto) {
    if (choix === d.recommandation) {
      dir.suivies = (dir.suivies ?? 0) + 1;
      dir.moral = borne(dir.moral + 2);
    } else {
      dir.ignorees = (dir.ignorees ?? 0) + 1;
      dir.moral = borne(dir.moral - (dir.personnalite === 'franc' || dir.personnalite === 'audacieux' ? 5 : 3));
    }
  }
  d.bilan = [`Décision : ${o.libelle}.`, ...textes].join(' ');
  if (auto) d.bilan = `Faute de décision, le cabinet a appliqué la recommandation. ${d.bilan}`;
  return d.bilan;
}

// ---------------------------------------------------------------------------------------------------------
// Affiches de Noël : on déplace vraiment les matchs au 25 décembre quand c'est possible.
// ---------------------------------------------------------------------------------------------------------

function jourDe(ligue: Ligue, mois: number, jourMois: number): number {
  const debut = dateDuJour(ligue, 0);
  const annee = mois >= 9 ? debut.getUTCFullYear() : debut.getUTCFullYear() + 1;
  return Math.round((Date.UTC(annee, mois - 1, jourMois) - debut.getTime()) / 864e5);
}

function programmerAffiches(ligue: Ligue, affiches: [string, string][]): number {
  const noel = jourDe(ligue, 12, 25);
  if (noel <= ligue.jour) return 0;
  let n = 0;
  const joue = (id: string, jour: number) => ligue.calendrier.some((m) => m.jour === jour && (m.domicile === id || m.exterieur === id));
  for (const [a, b] of affiches) {
    const deja = ligue.calendrier.find((m) => m.jour === noel && ((m.domicile === a && m.exterieur === b) || (m.domicile === b && m.exterieur === a)));
    if (deja) {
      n++;
      continue;
    }
    // Un match A-B pas encore joué, à déplacer ; ce jour-là, A et B ne jouent pas déjà à Noël.
    const m = ligue.calendrier.find(
      (x) =>
        x.phase === 'saison' &&
        x.jour > ligue.jour &&
        !ligue.resultats[x.id] &&
        ((x.domicile === a && x.exterieur === b) || (x.domicile === b && x.exterieur === a)),
    );
    if (!m) continue;
    const ancien = m.jour;
    // Les matchs de Noël de A ou B s'échangent avec la date libérée (si les adversaires y sont libres).
    const conflits = ligue.calendrier.filter((x) => x.jour === noel && x !== m && [a, b].some((t) => x.domicile === t || x.exterieur === t));
    const possible = conflits.every((x) => [x.domicile, x.exterieur].every((t) => t === a || t === b || !joue(t, ancien)));
    if (!possible) continue;
    for (const x of conflits) x.jour = ancien;
    m.jour = noel;
    n++;
  }
  return n;
}

// ---------------------------------------------------------------------------------------------------------
// Générateurs de dossiers
// ---------------------------------------------------------------------------------------------------------

const GRANDS_MARCHES = ['LAL', 'GSW', 'NYK', 'BOS', 'CHI', 'PHI', 'MIA', 'DAL', 'LAC', 'BKN'];

function topJoueurs(ligue: Ligue, n: number) {
  return Object.values(ligue.joueurs)
    .filter((j) => ligue.equipes.some((e) => e.id === j.equipeId))
    .sort((a, b) => b.general - a.general)
    .slice(0, n);
}

/** Note d'une affiche (0-10) : forces des deux équipes, stars, grands marchés. */
function noteAffiche(ligue: Ligue, a: string, b: string, forces: Map<string, number>): number {
  const stars = new Set(topJoueurs(ligue, 20).map((j) => j.equipeId));
  return (
    ((forces.get(a) ?? 0) + (forces.get(b) ?? 0)) / 2 +
    (stars.has(a) ? 1.5 : 0) +
    (stars.has(b) ? 1.5 : 0) +
    (GRANDS_MARCHES.includes(a) ? 1 : 0) +
    (GRANDS_MARCHES.includes(b) ? 1 : 0)
  );
}

function dossierNoel(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const f = forcesEquipes(ligue);
  const rang = new Map(f.map((x, i) => [x.id, ((f.length - i) / f.length) * 6]));
  const ids = f.map((x) => x.id);
  const paires = (liste: string[]) => {
    const res: [string, string][] = [];
    const pris = new Set<string>();
    for (let i = 0; i < liste.length && res.length < 5; i++)
      for (let k = i + 1; k < liste.length && res.length < 5; k++)
        if (!pris.has(liste[i]) && !pris.has(liste[k])) {
          res.push([liste[i], liste[k]]);
          pris.add(liste[i]);
          pris.add(liste[k]);
        }
    return res;
  };
  const meilleurs = paires(ids.slice(0, 10));
  const stars = paires([...new Set(topJoueurs(ligue, 30).map((j) => j.equipeId))]);
  const marches = paires(GRANDS_MARCHES.filter((id) => ids.includes(id)));
  const options: OptionDossier[] = [
    { libelle: 'Les meilleures équipes', aff: meilleurs },
    { libelle: 'Les plus grandes stars', aff: stars },
    { libelle: 'Les grands marchés (LA, New York, Boston…)', aff: marches },
  ].map(({ libelle, aff }) => {
    const note = aff.reduce((s, [a, b]) => s + noteAffiche(ligue, a, b, rang), 0) / Math.max(1, aff.length);
    return {
      libelle,
      detail: aff.map(([a, b]) => `${ligue.equipes.find((e) => e.id === a)?.nom} – ${ligue.equipes.find((e) => e.id === b)?.nom}`).join(' · '),
      effets: { audience: Math.round((note - 6) * 1.6 * 10) / 10, proprios: GRANDS_MARCHES.includes(aff[0]?.[0] ?? '') ? 1 : 0 },
      revenus: Math.round((note - 5) * 12),
      actions: [{ type: 'noel', affiches: aff } as ActionDossier],
    };
  });
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `noel-${ligue.saison}`,
      dep: 'evenements',
      titre: 'Les affiches du jour de Noël',
      texte: `Le 25 décembre, toute l’Amérique regarde la ${LIGUE}. Le département du calendrier a préparé trois séries de cinq affiches ; les matchs seront déplacés au 25 décembre.`,
      echeance: instant(ligue) + 14,
      options,
    },
    rng,
  );
}

function dossierAllStar(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const cible = ligue.saison + 2;
  const hotes = ligue.hotesAllStar ?? {};
  if (hotes[cible]) return;
  const recents = new Set([villeAllStar(ligue, ligue.saison), villeAllStar(ligue, ligue.saison + 1)]);
  const candidats = ligue.equipes
    .filter((e) => !recents.has(e.id))
    .map((e) => e.id)
    .sort(() => rng.suivant() - 0.5)
    .slice(0, 3);
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `allstar-${cible}`,
      dep: 'evenements',
      titre: `Qui organisera l’All-Star Game ${cible} ?`,
      texte: 'Trois villes ont déposé leur candidature. Le département des événements a étudié les salles, les hôtels et les garanties financières.',
      echeance: instant(ligue) + 20,
      options: candidats.map((id) => {
        const grand = GRANDS_MARCHES.includes(id);
        return {
          libelle: ligue.equipes.find((e) => e.id === id)!.ville,
          detail: grand ? 'Grand marché : plus de recettes et de sponsors' : 'Ville qui n’a pas eu l’All-Star depuis longtemps : les propriétaires apprécient',
          effets: grand ? { audience: 1.5, proprios: -0.5 } : { proprios: 2, image: 1 },
          revenus: grand ? 30 : 10,
          actions: [{ type: 'allstar', saison: cible, equipeId: id } as ActionDossier],
        };
      }),
    },
    rng,
  );
}

function dossierAltercation(ligue: Ligue, siege: Siege, rng: Aleatoire, r: ResultatMatch) {
  const lignes = r.box.filter((l) => l.sec > 600);
  const dom = lignes.filter((l) => l.equipeId === r.domicile);
  const ext = lignes.filter((l) => l.equipeId === r.exterieur);
  if (!dom.length || !ext.length) return;
  const [ja, jb] = rng.chance(0.5) ? [dom, ext] : [ext, dom];
  const a = ligue.joueurs[ja[rng.entier(0, ja.length - 1)].joueurId];
  const b = ligue.joueurs[jb[rng.entier(0, jb.length - 1)].joueurId];
  if (!a || !b) return;
  const star = a.general >= 85;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `bagarre-${ligue.saison}-${r.id}`,
      dep: 'operations',
      titre: `Altercation entre ${a.nom} et ${b.nom}`,
      texte: `Échauffourée au ${nomEq(ligue, r.domicile)}–${nomEq(ligue, r.exterieur)} : ${a.nom} a poussé ${b.nom} au sol, les bancs se sont vidés. Les images tournent en boucle.${star ? ` ${a.nom} est l’une des stars de la ligue : les diffuseurs s’inquiètent.` : ''}`,
      echeance: instant(ligue) + 2,
      equipes: [a.equipeId, b.equipeId],
      joueurs: [a.id, b.id],
      options: [
        { libelle: 'Amende seulement', detail: `${a.nom} : 50 000 $`, effets: { image: -3, joueurs: 2, arbitrage: -1, audience: star ? 1 : 0 } },
        {
          libelle: `Suspendre ${a.nom} 1 match`,
          detail: 'et une amende',
          effets: { image: 1, joueurs: -1 },
          actions: [{ type: 'suspension', joueurId: a.id, matchs: 1 }],
        },
        {
          libelle: `Suspendre ${a.nom} 3 matchs et ${b.nom} 1 match`,
          detail: 'tolérance zéro',
          effets: { image: 3, joueurs: -4, proprios: -1, audience: star ? -1.5 : 0 },
          actions: [
            { type: 'suspension', joueurId: a.id, matchs: 3 },
            { type: 'suspension', joueurId: b.id, matchs: 1 },
          ],
        },
      ],
    },
    rng,
  );
}

function dossierArbitrage(ligue: Ligue, siege: Siege, rng: Aleatoire, r: ResultatMatch) {
  const perdant = r.scoreDom > r.scoreExt ? r.exterieur : r.domicile;
  const gagnant = perdant === r.domicile ? r.exterieur : r.domicile;
  const playoffs = r.phase === 'playoffs';
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `arbitrage-${r.id}`,
      dep: 'arbitrage',
      titre: `Polémique d’arbitrage : ${nomEq(ligue, gagnant)} ${Math.max(r.scoreDom, r.scoreExt)}-${Math.min(r.scoreDom, r.scoreExt)} ${nomEq(ligue, perdant)}`,
      texte: `Les ${nomEq(ligue, perdant)} dénoncent une faute non sifflée dans la dernière minute${playoffs ? ' d’un match de playoffs' : ''}. Leur propriétaire exige des explications ; les réseaux s’enflamment.`,
      echeance: instant(ligue) + 2,
      equipes: [perdant, gagnant],
      options: [
        { libelle: 'Publier le rapport des 2 dernières minutes et reconnaître l’erreur', effets: { arbitrage: 2, image: 2, proprios: 1 } },
        { libelle: 'Soutenir publiquement les arbitres', effets: { arbitrage: -1, image: -1, proprios: -1.5, joueurs: -1 } },
        { libelle: 'Écarter l’arbitre pour le reste de la saison', effets: { arbitrage: -2, image: 1.5, proprios: 2, joueurs: 1 } },
      ],
    },
    rng,
  );
}

function dossierTanking(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const lignes = classementLigue(
    ligue.equipes,
    Object.values(ligue.resultats).filter((x) => x.phase === 'saison'),
  );
  const dernier = lignes[lignes.length - 1];
  if (!dernier) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `tanking-${ligue.saison}`,
      dep: 'operations',
      titre: `Soupçons de tanking à ${nomEq(ligue, dernier.equipeId)}`,
      texte: `${nomEq(ligue, dernier.equipeId)} (${dernier.v}-${dernier.d}) laisse ses titulaires au repos dans les fins de match. Plusieurs propriétaires réclament une réaction.`,
      echeance: instant(ligue) + 5,
      equipes: [dernier.equipeId],
      options: [
        { libelle: 'Ouvrir une enquête officielle', effets: { image: 2.5, proprios: 1.5, joueurs: -1 }, cout: 1.5 },
        { libelle: 'Simple rappel à l’ordre', effets: { image: 0.5 } },
        {
          libelle: 'Proposer une loterie plus plate au vote de l’été',
          detail: 'les 3 pires bilans à égalité de chances',
          effets: { image: 2, proprios: -1 },
          actions: [{ type: 'proposition', cle: 'loterie', valeur: '321' }],
        },
        { libelle: 'Ne rien faire', effets: { image: -2.5, audience: -0.5 } },
      ],
    },
    rng,
  );
}

function dossierRepos(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const star = topJoueurs(ligue, 25).find((j) => j.blessure?.nom === 'Repos');
  if (!star) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `repos-${ligue.saison}`,
      dep: 'operations',
      titre: `${star.nom} au repos un soir de match télévisé`,
      texte: `${nomEq(ligue, star.equipeId)} a laissé ${star.nom}, en pleine forme, en civil pour un match diffusé à l’échelle nationale. Le diffuseur proteste.`,
      echeance: instant(ligue) + 3,
      equipes: [star.equipeId],
      joueurs: [star.id],
      options: [
        { libelle: 'Amende de 100 000 $ au club (règle de participation)', effets: { audience: 1, proprios: -1, image: 1 } },
        { libelle: 'Un simple avertissement', effets: { audience: -0.5 } },
        { libelle: 'Laisser les clubs gérer la santé de leurs joueurs', effets: { joueurs: 2.5, audience: -1.5, proprios: 0.5 } },
      ],
    },
    rng,
  );
}

function dossierPartage(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `partage-${ligue.saison}`,
      dep: 'finances',
      titre: 'Les petits marchés réclament plus de partage des revenus',
      texte:
        'Une dizaine de propriétaires de petits marchés (Memphis, Indiana, Utah…) demandent une plus grosse part des revenus partagés. Les grands marchés (Los Angeles, New York, Golden State) s’y opposent.',
      echeance: instant(ligue) + 12,
      options: [
        { libelle: 'Augmenter le partage des revenus', effets: { proprios: 1.5, image: 1 }, revenus: -10 },
        { libelle: 'Fonds d’aide ponctuel (payé par le siège)', effets: { proprios: 2 }, cout: 6 },
        { libelle: 'Statu quo', effets: { proprios: -1.5 } },
      ],
    },
    rng,
  );
}

function dossierTaxe(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const s = seuilsCap(ligue.saison);
  const payeurs = ligue.equipes
    .map((e) => ({ id: e.id, masse: masseSalariale(effectif(ligue, e.id).filter((j) => j.contrat?.type !== 'twoWay')) }))
    .filter((x) => x.masse > s.taxe)
    .sort((a, b) => b.masse - a.masse);
  if (!payeurs.length) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `taxe-${ligue.saison}`,
      dep: 'finances',
      titre: `Taxe de luxe : ${payeurs.length} équipe${payeurs.length > 1 ? 's' : ''} au-dessus du seuil`,
      texte: `Au-dessus du seuil de la taxe : ${payeurs
        .slice(0, 5)
        .map((p) => `${nomEq(ligue, p.id)} (${Math.round(p.masse / 1e6)} M$)`)
        .join(', ')}. Les autres propriétaires veulent savoir où ira l’argent de la taxe.`,
      echeance: instant(ligue) + 15,
      equipes: payeurs.map((p) => p.id),
      options: [
        { libelle: 'Redistribuer la taxe aux équipes qui ne la paient pas (comme aujourd’hui)', effets: { proprios: 1 } },
        { libelle: 'Une partie pour le développement des jeunes en Afrique', effets: { mondial: 2.5, image: 1.5, proprios: -1.5 } },
        { libelle: 'Une partie pour un fonds santé des anciens joueurs', effets: { joueurs: 3, image: 1.5, proprios: -1.5 } },
      ],
    },
    rng,
  );
}

function dossierStreaming(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  if (siege.projets.streaming) return;
  const offre = offreNouveauLot(ligue, rng);
  if (!offre) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `streaming-${ligue.saison}`,
      dep: 'medias',
      titre: `${offre.d.icone} ${offre.d.nom} veut son lot de matchs ${LIGUE}`,
      texte: `${offre.d.nom} n’a pas eu de lot lors du grand contrat national. La plateforme propose un 4e lot : un match chaque dimanche après-midi, en plus des trois diffuseurs actuels. Le département des médias a négocié deux versions de l’accord.`,
      echeance: instant(ligue) + 10,
      options: offre.options,
    },
    rng,
  );
}

function dossierSante(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `sante-${ligue.saison}`,
      dep: 'juridique',
      titre: 'Le syndicat des joueurs réclame plus de repos',
      texte: 'Après une saison riche en blessures, la NBPA demande moins de back-to-backs et des déplacements allégés. Son président veut te rencontrer.',
      echeance: instant(ligue) + 20,
      options: [
        {
          libelle: 'Accepter : moins de back-to-backs et voyages allégés',
          detail: 'moins de blessures dans toute la ligue',
          effets: { joueurs: 5, proprios: -2, audience: 0.5 },
          revenus: -35,
          actions: [{ type: 'blessures', facteur: 0.93 }],
        },
        {
          libelle: 'Proposer une saison courte (65 matchs) au vote des propriétaires',
          effets: { joueurs: 3, proprios: -2.5 },
          actions: [{ type: 'proposition', cle: 'format', valeur: 'courte' }],
        },
        { libelle: 'Refuser : le calendrier ne bouge pas', effets: { joueurs: -4, proprios: 1.5 } },
      ],
    },
    rng,
  );
}

function dossierAfrique(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  if (siege.projets.afrique) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `afrique-${ligue.saison}`,
      dep: 'international',
      titre: 'Afrique : un grand projet de développement du basket ?',
      texte: `Le talent est partout en Afrique, les moyens beaucoup moins. Le département international propose un projet de développement, pas une affaire d’argent : des académies dans chaque club, des salles, la diffusion des matchs pour donner de la visibilité aux clubs et aux joueurs, et des clubs qui gagnent enfin leur vie. Le grand plan ouvre les consultations pour une ${LIGUE} Africa League.`,
      echeance: instant(ligue) + 25,
      options: [
        {
          libelle: 'Grand plan Afrique (académies, visibilité, aide aux clubs)',
          effets: { mondial: 5, image: 4, joueurs: 1, proprios: -1 },
          cout: 8,
          actions: [
            { type: 'projet', projet: 'afrique', etat: 'Grand plan lancé' },
            { type: 'inter', inter: { op: 'demarrer', ligue: 'afrique' } },
          ],
        },
        { libelle: 'Soutien modeste', effets: { mondial: 2, image: 1 }, cout: 2, actions: [{ type: 'projet', projet: 'afrique', etat: 'Soutien modeste' }] },
        { libelle: 'Plus tard', effets: { mondial: -1 } },
      ],
    },
    rng,
  );
}

function dossierEurope(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  if (siege.projets.europe) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `europe-${ligue.saison}`,
      dep: 'international',
      titre: 'Des propriétaires de clubs européens veulent te rencontrer',
      texte: `Des propriétaires de clubs de Madrid, Londres, Paris et Milan sont prêts à discuter d’une « ${LIGUE} Europe ». Ton directeur de l’international peut organiser une première réunion.`,
      echeance: instant(ligue) + 30,
      options: [
        {
          libelle: 'Ouvrir les discussions officiellement',
          effets: { mondial: 3, audience: 0.5, proprios: 0.5 },
          cout: 1,
          actions: [
            { type: 'projet', projet: 'europe', etat: 'Discussions ouvertes' },
            { type: 'inter', inter: { op: 'demarrer', ligue: 'europe' } },
          ],
        },
        { libelle: 'Discussions discrètes, sans annonce', effets: { mondial: 1 }, actions: [{ type: 'projet', projet: 'europe', etat: 'Contacts discrets' }] },
        { libelle: 'Pas maintenant', effets: { mondial: -1 } },
      ],
    },
    rng,
  );
}

function dossierCritique(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const j = topJoueurs(ligue, 40)[rng.entier(0, 39)];
  if (!j) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `critique-${ligue.saison}-${j.id}`,
      dep: 'communication',
      titre: `${j.nom} s’en prend aux arbitres en conférence de presse`,
      texte: `« La ligue protège certaines équipes », a lâché ${j.nom} (${nomEq(ligue, j.equipeId)}) après une défaite. La vidéo fait des millions de vues.`,
      echeance: instant(ligue) + 3,
      equipes: [j.equipeId],
      joueurs: [j.id],
      options: [
        { libelle: 'Amende de 35 000 $', effets: { arbitrage: 1.5, joueurs: -1 } },
        { libelle: 'L’appeler et en parler en privé', effets: { joueurs: 1.5, arbitrage: -0.5 } },
        { libelle: 'Ignorer', effets: { arbitrage: -1.5, image: -0.5 } },
      ],
    },
    rng,
  );
}

function dossierParis(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const candidats = Object.values(ligue.joueurs).filter((j) => ligue.equipes.some((e) => e.id === j.equipeId) && j.general < 78 && j.general >= 68);
  const j = candidats[rng.entier(0, candidats.length - 1)];
  if (!j) return;
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `paris-${ligue.saison}`,
      dep: 'operations',
      titre: `Paris sportifs : ${j.nom} soupçonné`,
      texte: `Un opérateur de paris a signalé des mises suspectes sur les statistiques de ${j.nom} (${nomEq(ligue, j.equipeId)}). Le FBI s’intéresse à l’affaire. C’est le genre de scandale qui peut abîmer la ligue pour longtemps.`,
      echeance: instant(ligue) + 3,
      equipes: [j.equipeId],
      joueurs: [j.id],
      options: [
        {
          libelle: 'Suspension immédiate le temps de l’enquête',
          detail: 'environ 20 matchs',
          effets: { image: 3, joueurs: -3, audience: -0.5 },
          actions: [{ type: 'suspension', joueurId: j.id, matchs: 20 }],
        },
        { libelle: 'Enquête interne discrète, il continue de jouer', effets: { image: -4, joueurs: 1.5 }, cout: 1 },
        { libelle: 'Interdire les paris sur les stats individuelles (manque à gagner)', effets: { image: 4, proprios: -2 }, revenus: -60 },
      ],
    },
    rng,
  );
}

function dossierNBACares(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `cares-${ligue.saison}`,
      dep: 'communication',
      titre: `Campagne ${LIGUE} Cares de la saison`,
      texte: 'Le département communication propose la grande campagne caritative de la saison, avec les joueurs volontaires.',
      echeance: instant(ligue) + 15,
      options: [
        { libelle: 'Grande campagne nationale (écoles et terrains)', effets: { image: 4, joueurs: 1.5, audience: 0.5 }, cout: 3 },
        { libelle: 'Campagne mondiale (Afrique, Asie, Amérique latine)', effets: { image: 2.5, mondial: 3 }, cout: 3.5 },
        { libelle: 'Campagne minimale', effets: { image: -1 } },
      ],
    },
    rng,
  );
}

function dossierDiffuseur(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  const us = tvDe(ligue).contrats.filter((c) => c.marche === 'us' && c.grille?.length);
  if (!us.length) return;
  const c = [...us].sort((a, b) => a.satisfaction - b.satisfaction)[0];
  const d = diffuseurTV(c.diffuseur);
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `diffuseur-${ligue.saison}`,
      dep: 'medias',
      titre: `${d.icone} ${d.nom} veut de meilleures affiches`,
      texte: `${d.nom} (${c.lot}) trouve ses soirées trop faibles et demande plus d’affiches entre grands marchés et stars, quitte à bousculer le calendrier. Les petits marchés grincent des dents.`,
      echeance: instant(ligue) + 10,
      options: [
        {
          libelle: 'Accepter',
          effets: { audience: 2.5, proprios: -1, joueurs: -1 },
          revenus: 60,
          actions: [{ type: 'tv', tv: { op: 'satisfaction', contrat: c.id, delta: 15 } }],
        },
        {
          libelle: 'Accepter mais avec des affiches de petits marchés',
          effets: { audience: 1, proprios: 1 },
          revenus: 25,
          actions: [{ type: 'tv', tv: { op: 'satisfaction', contrat: c.id, delta: 6 } }],
        },
        { libelle: 'Refuser', effets: { audience: -1, proprios: 0.5 }, actions: [{ type: 'tv', tv: { op: 'satisfaction', contrat: c.id, delta: -8 } }] },
      ],
    },
    rng,
  );
}

function dossierPlafond(ligue: Ligue, siege: Siege, rng: Aleatoire) {
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `plafond-${ligue.saison}`,
      dep: 'finances',
      titre: 'Revenus de la saison : comment les présenter au syndicat ?',
      texte: `Les revenus de la ligue atteignent ${(siege.revenus / 1000).toFixed(1).replace('.', ',')} milliards de dollars. Le plafond salarial suit les revenus ; le syndicat veut sa part, les propriétaires veulent lisser la hausse.`,
      echeance: instant(ligue) + 40,
      options: [
        { libelle: 'Hausse complète : les joueurs touchent leur part', effets: { joueurs: 3, proprios: -2 } },
        { libelle: 'Hausse lissée sur deux saisons', effets: { joueurs: -1, proprios: 1.5 } },
        { libelle: 'Négocier un bonus pour les retraités en échange du lissage', effets: { joueurs: 1.5, proprios: 0.5, image: 1 }, cout: 2 },
      ],
    },
    rng,
  );
}

// ---------------------------------------------------------------------------------------------------------
// Missions confiées aux directeurs
// ---------------------------------------------------------------------------------------------------------

export interface TypeMission {
  id: string;
  dep: Departement;
  titre: string;
  texte: string;
  duree: number;
  cout: number;
}

export const MISSIONS: TypeMission[] = [
  {
    id: 'audit',
    dep: 'finances',
    titre: 'Audit des finances des franchises',
    texte: 'Repérer les clubs en difficulté et ceux qui trichent avec le cap.',
    duree: 21,
    cout: 0.8,
  },
  {
    id: 'sponsors',
    dep: 'finances',
    titre: 'Chercher de nouveaux sponsors pour la ligue',
    texte: 'Maillots, ballons, partenaires officiels.',
    duree: 30,
    cout: 1,
  },
  {
    id: 'formation',
    dep: 'arbitrage',
    titre: 'Programme de formation des arbitres',
    texte: `Stages vidéo, nouveaux arbitres de la ${LIGUE_DEV}.`,
    duree: 35,
    cout: 2,
  },
  {
    id: 'droits',
    dep: 'medias',
    titre: 'Vendre les droits TV à l’étranger',
    texte: 'Inde, Brésil, Nigeria, Indonésie : de nouveaux marchés.',
    duree: 40,
    cout: 1,
  },
  { id: 'reseaux', dep: 'communication', titre: 'Campagne sur les réseaux sociaux', texte: 'Highlights, coulisses, créateurs de contenu.', duree: 20, cout: 1 },
  {
    id: 'nbpa',
    dep: 'juridique',
    titre: 'Rencontrer le syndicat des joueurs',
    texte: 'Désamorcer les tensions avant qu’elles ne grossissent.',
    duree: 14,
    cout: 0.3,
  },
  { id: 'sondage', dep: 'juridique', titre: 'Sonder les propriétaires', texte: 'Savoir ce que pense le Board avant le vote de l’été.', duree: 14, cout: 0.2 },
  {
    id: 'etudeEurope',
    dep: 'international',
    titre: `Étude de faisabilité ${LIGUE} Europe`,
    texte: 'Villes, salles, clubs partenaires, calendrier.',
    duree: 60,
    cout: 3,
  },
  {
    id: 'tournee',
    dep: 'international',
    titre: 'Tournée de promotion en Afrique et en Asie',
    texte: 'Camps Basketball Without Borders, visites de joueurs.',
    duree: 30,
    cout: 1.5,
  },
  {
    id: 'regles',
    dep: 'operations',
    titre: 'Étudier un changement de règle',
    texte: 'Analyser une réforme avant de la proposer au vote.',
    duree: 30,
    cout: 0.5,
  },
  { id: 'calendrier', dep: 'evenements', titre: 'Optimiser le calendrier', texte: 'Moins de back-to-backs et de longs voyages.', duree: 30, cout: 0.6 },
  {
    id: 'briefing',
    dep: 'cabinet',
    titre: 'Note de synthèse sur l’état de la ligue',
    texte: 'Ton chef de cabinet fait le tour des départements.',
    duree: 7,
    cout: 0,
  },
];

/** Tu confies une mission à un directeur. */
export function confierMission(ligue: Ligue, missionId: string): string | null {
  const siege = siegeDe(ligue);
  const m = MISSIONS.find((x) => x.id === missionId);
  if (!m) return 'Mission inconnue.';
  const d = directeurDe(siege, m.dep);
  if (d.interim) return 'Le poste est vacant : recrute d’abord un directeur.';
  if (d.mission) return `${d.nom} est déjà sur une mission.`;
  if (budgetRestant(siege) < m.cout) return 'Le budget du siège ne suffit plus cette saison.';
  const debut = instant(ligue);
  d.mission = { id: m.id, debut, fin: debut + m.duree };
  siege.depenses += m.cout;
  return null;
}

export const budgetRestant = (siege: Siege) => Math.round((siege.budget - masseSalarialeSiege(siege) - siege.depenses) * 10) / 10;

function terminerMission(ligue: Ligue, siege: Siege, d: Directeur, rng: Aleatoire): void {
  const m = MISSIONS.find((x) => x.id === d.mission!.id)!;
  d.mission = undefined;
  // Réussite : dépend de la compétence (et un peu de la chance).
  const q = (d.competence - 45) / 45 + rng.normale(0, 0.25);
  const reussi = q > 0.25;
  const i = siege.indicateurs;
  const lignes: string[] = [];
  const bouger = (k: Indicateur, v: number) => {
    i[k] = borne(i[k] + v);
  };
  switch (m.id) {
    case 'audit': {
      const s = seuilsCap(ligue.saison);
      const masses = ligue.equipes
        .map((e) => ({ id: e.id, masse: masseSalariale(effectif(ligue, e.id).filter((j) => j.contrat?.type !== 'twoWay')) }))
        .sort((a, b) => b.masse - a.masse);
      lignes.push(
        `Masses salariales les plus élevées : ${masses
          .slice(0, 3)
          .map((x) => `${nomEq(ligue, x.id)} (${Math.round(x.masse / 1e6)} M$)`)
          .join(', ')}.`,
      );
      lignes.push(
        `Les plus basses : ${masses
          .slice(-3)
          .map((x) => `${nomEq(ligue, x.id)} (${Math.round(x.masse / 1e6)} M$)`)
          .join(', ')}.`,
      );
      lignes.push(
        `${masses.filter((x) => x.masse > s.taxe).length} équipe(s) au-dessus de la taxe, ${masses.filter((x) => x.masse < s.plancher).length} sous le plancher.`,
      );
      bouger('proprios', reussi ? 1.5 : 0);
      break;
    }
    case 'sponsors': {
      const gain = reussi ? Math.round(40 + q * 60) : Math.round(10 + q * 10);
      siege.revenus += Math.max(0, gain);
      lignes.push(reussi ? `Trois nouveaux partenaires signés : +${gain} M$ par an.` : `Un seul petit partenaire : +${Math.max(0, gain)} M$ par an.`);
      bouger('proprios', reussi ? 1 : 0);
      break;
    }
    case 'formation':
      bouger('arbitrage', reussi ? 4 + q * 2 : 1);
      lignes.push(reussi ? 'Les arbitres ont suivi le programme : moins d’erreurs relevées dans les rapports.' : 'Programme mal suivi : peu d’effet.');
      break;
    case 'droits': {
      const gain = reussi ? Math.round(50 + q * 80) : 15;
      siege.revenus += gain;
      bouger('mondial', reussi ? 3 : 1);
      lignes.push(`Droits vendus dans ${reussi ? 'quatre' : 'un'} nouveau${reussi ? 'x' : ''} pays : +${gain} M$ par an.`);
      break;
    }
    case 'reseaux':
      bouger('audience', reussi ? 2 : 0.5);
      bouger('image', reussi ? 1.5 : -0.5);
      lignes.push(reussi ? `Campagne virale : la ${LIGUE} rajeunit son public.` : 'Campagne passée inaperçue, un post maladroit a même été critiqué.');
      break;
    case 'nbpa':
      bouger('joueurs', reussi ? 4 : 1);
      lignes.push(reussi ? 'Rencontre constructive : le syndicat salue ton ouverture.' : 'Rencontre tendue, mais le dialogue reste ouvert.');
      break;
    case 'sondage': {
      lignes.push(`Les propriétaires te jugent à ${Math.round(i.proprios)}/100.`);
      lignes.push(
        i.proprios >= 60
          ? 'Ils te soutiennent : c’est le moment de proposer des réformes.'
          : i.proprios >= 40
            ? 'Soutien mitigé : évite les réformes qui coûtent de l’argent aux clubs.'
            : 'Ils sont mécontents : un vote de défiance n’est pas à exclure.',
      );
      break;
    }
    case 'etudeEurope':
      siege.projets.europe = reussi ? 'Étude favorable' : 'Étude prudente';
      bouger('mondial', reussi ? 2 : 0.5);
      lignes.push(
        reussi
          ? 'Conclusion : 12 villes européennes peuvent accueillir une franchise (Londres, Paris, Madrid, Berlin, Milan, Barcelone…). Les clubs sont prêts à discuter.'
          : 'Conclusion prudente : les salles et les droits TV posent problème, il faudra du temps.',
      );
      break;
    case 'tournee':
      bouger('mondial', reussi ? 3.5 : 1);
      bouger('image', reussi ? 1 : 0);
      lignes.push(reussi ? 'Tournée réussie : salles pleines à Lagos, Dakar, Manille et Jakarta.' : 'Tournée écourtée, quelques camps annulés.');
      break;
    case 'regles':
      lignes.push(
        reussi
          ? 'Étude rendue : une loterie plus plate découragerait le tanking sans fâcher les petits marchés. Proposition ajoutée au vote de l’été.'
          : 'Étude peu concluante : mieux vaut ne rien proposer pour l’instant.',
      );
      if (reussi) proposerCommissaire(ligue, 'loterie', '321');
      break;
    case 'calendrier':
      siege.facteurBlessures = Math.max(0.85, (siege.facteurBlessures ?? 1) * (reussi ? 0.96 : 0.99));
      bouger('joueurs', reussi ? 2 : 0.5);
      lignes.push(
        reussi ? 'Le prochain calendrier aura nettement moins de back-to-backs : moins de blessures attendues.' : 'Petits gains seulement sur le calendrier.',
      );
      break;
    case 'briefing':
      lignes.push(...etatDesLieux(ligue, siege));
      break;
  }
  d.moral = borne(d.moral + (reussi ? 3 : -2));
  const rapport: Rapport = {
    id: `mission-${m.id}-${instant(ligue)}`,
    quand: instant(ligue),
    titre: `Mission terminée : ${m.titre}`,
    auteur: `${d.nom}, ${DEPARTEMENTS[d.dep].poste}`,
    sections: [{ titre: reussi ? 'Mission réussie' : 'Résultat décevant', lignes }],
  };
  ajouterRapport(siege, rapport);
  notifier(ligue, { cat: 'siege', titre: `${DEPARTEMENTS[d.dep].icone} ${rapport.titre}`, texte: lignes[0] ?? '', page: 'rapports', pageId: rapport.id });
}

function ajouterRapport(siege: Siege, r: Rapport) {
  siege.rapports.push(r);
  if (siege.rapports.length > 80) siege.rapports.splice(0, siege.rapports.length - 80);
}

function etatDesLieux(_ligue: Ligue, siege: Siege): string[] {
  const i = siege.indicateurs;
  const faible = [...ORDRE_INDICATEURS].sort((a, b) => i[a] - i[b])[0];
  const fort = [...ORDRE_INDICATEURS].sort((a, b) => i[b] - i[a])[0];
  return [
    `Point fort : ${INDICATEURS[fort].nom.toLowerCase()} (${Math.round(i[fort])}/100).`,
    `Point faible : ${INDICATEURS[faible].nom.toLowerCase()} (${Math.round(i[faible])}/100) — à surveiller.`,
    `Revenus de la ligue : ${(siege.revenus / 1000).toFixed(2).replace('.', ',')} milliards de dollars par an, dont ${(totalTV(_ligue) / 1000).toFixed(2).replace('.', ',')} de droits TV.`,
    `Budget du siège restant : ${budgetRestant(siege)} M$.`,
  ];
}

// ---------------------------------------------------------------------------------------------------------
// Recrutement
// ---------------------------------------------------------------------------------------------------------

/** Indemnité de départ : la moitié du salaire restant. */
export const indemnite = (ligue: Ligue, d: Directeur) => Math.round(d.salaire * Math.max(1, d.finContrat - ligue.saison + 1) * 0.5 * 10) / 10;

export function renvoyer(ligue: Ligue, directeurId: string): string | null {
  const siege = siegeDe(ligue);
  const d = siege.directeurs.find((x) => x.id === directeurId);
  if (!d || d.interim) return null;
  siege.depenses += indemnite(ligue, d);
  for (const x of siege.directeurs) if (x !== d && !x.interim) x.moral = borne(x.moral - 2);
  const i = siege.directeurs.indexOf(d);
  siege.directeurs[i] = { ...d, id: `interim-${d.dep}-${instant(ligue)}`, nom: 'Poste vacant', interim: true, mission: undefined, competence: 42, salaire: 0 };
  publier(ligue, {
    type: 'evenement',
    titre: `${LIGUE} : ${d.nom} quitte son poste de ${DEPARTEMENTS[d.dep].poste.toLowerCase()}`,
    texte: `Le bureau du commissaire se sépare de ${d.nom}. Le cabinet assure l’intérim.`,
    equipes: [],
    joueurs: [],
    importance: 1,
  });
  return `${d.nom} est remercié. Indemnité : ${indemnite(ligue, d)} M$.`;
}

export function recruter(ligue: Ligue, candidatId: string): string | null {
  const siege = siegeDe(ligue);
  const c = siege.candidats.find((x) => x.id === candidatId);
  if (!c) return 'Candidat introuvable.';
  const actuel = directeurDe(siege, c.dep);
  if (!actuel.interim) return `Le poste est occupé par ${actuel.nom} : remercie-le d’abord.`;
  const reste = budgetRestant(siege);
  if (reste < c.salaire) return `Budget insuffisant : il reste ${reste} M$ cette saison, ${c.nom} demande ${c.salaire} M$.`;
  siege.directeurs[siege.directeurs.indexOf(actuel)] = { ...c, depuis: ligue.saison, finContrat: ligue.saison + 2, moral: 75 };
  siege.candidats = siege.candidats.filter((x) => x.id !== c.id);
  publier(ligue, {
    type: 'evenement',
    titre: `${LIGUE} : ${c.nom} nommé ${DEPARTEMENTS[c.dep].poste.toLowerCase()}`,
    texte: `${c.nom}, ${c.parcours}, rejoint le bureau du commissaire.`,
    equipes: [],
    joueurs: [],
    importance: 1,
  });
  return null;
}

/** Prolonger un directeur (2 ans) : il demande une petite augmentation. */
export function prolongerDirecteur(ligue: Ligue, directeurId: string): string | null {
  const siege = siegeDe(ligue);
  const d = siege.directeurs.find((x) => x.id === directeurId);
  if (!d || d.interim) return null;
  if (d.moral < 35) return `${d.nom} ne veut pas prolonger : il ne se sent pas écouté.`;
  d.salaire = Math.round(d.salaire * 1.08 * 10) / 10;
  d.finContrat = Math.max(d.finContrat, ligue.saison) + 2;
  d.moral = borne(d.moral + 5);
  return null;
}

// ---------------------------------------------------------------------------------------------------------
// Agenda
// ---------------------------------------------------------------------------------------------------------

function construireAgenda(ligue: Ligue, siege: Siege): void {
  const s = ligue.saison;
  const a = s - 1;
  const jour = (j: number) => versInstant(dateDuJour(ligue, j));
  const finSaison = Math.max(0, ...ligue.calendrier.filter((m) => m.phase === 'saison').map((m) => m.jour));
  const evts: Omit<EvenementAgenda, 'id'>[] = [
    { quand: jour(0), titre: 'Opening Night', texte: 'Coup d’envoi de la saison : ton discours avant le premier match.', icone: '🏀', dep: 'evenements' },
    {
      quand: date(a, 11, 1),
      titre: 'Choix des affiches de Noël',
      texte: 'Le département du calendrier te présente ses propositions.',
      icone: '🎄',
      dep: 'evenements',
    },
    { quand: date(a, 12, 25), titre: 'Matchs de Noël', texte: 'La journée la plus regardée de la saison régulière.', icone: '🎄', dep: 'medias' },
    {
      quand: jour(jourDeadline(ligue)),
      titre: 'Trade deadline',
      texte: 'Dernier jour des échanges : le département des opérations valide les transactions.',
      icone: '🔁',
      dep: 'operations',
    },
    {
      quand: jour(jourAllStar(ligue)),
      titre: 'All-Star Game',
      texte: 'Week-end All-Star : conférence de presse annuelle du commissaire.',
      icone: '⭐',
      dep: 'evenements',
    },
    { quand: jour(finSaison), titre: 'Fin de la saison régulière', texte: 'Le classement final, puis le play-in.', icone: '🏁' },
    { quand: jour(finSaison) + 15, titre: 'Début des playoffs', texte: 'Seize équipes, un trophée.', icone: '🏆' },
    { quand: date(s, 6, 4), titre: `Finales ${LIGUE}`, texte: 'Tu remettras le trophée Larry O’Brian.', icone: '🏆', dep: 'evenements' },
    { quand: date(s, 6, 22), titre: `Draft ${LIGUE}`, texte: 'Tu annonces les choix du premier tour sur la scène.', icone: '🎓', dep: 'evenements' },
    { quand: date(s, 6, 23), titre: 'Évaluation par le Board of Governors', texte: 'Les propriétaires jugent ta saison.', icone: '🎩', dep: 'cabinet' },
    { quand: date(s, 7, 1), titre: 'Ouverture de la free agency', texte: 'Le département juridique enregistre les contrats.', icone: '✍️', dep: 'juridique' },
    {
      quand: date(s, 7, 10),
      titre: 'Réunion annuelle des propriétaires',
      texte: 'Les changements de règles au vote (il faut les trois quarts des voix).',
      icone: '🗳️',
      dep: 'juridique',
    },
  ];
  siege.agenda = siege.agenda.filter((e) => e.quand >= instant(ligue) - 400);
  for (const e of evts) siege.agenda.push({ ...e, id: `${s}-${e.titre}` });
  siege.agenda.sort((x, y) => x.quand - y.quand);
}

export function prochainsEvenements(ligue: Ligue, n = 6): EvenementAgenda[] {
  const now = instant(ligue);
  const siege = ligue.siege;
  if (!siege) return [];
  const evts = siege.agenda.filter((e) => e.quand >= now);
  // Échéances des dossiers et fins de mission.
  for (const d of dossiersOuverts(ligue))
    evts.push({ id: `dos-${d.id}`, quand: d.echeance, titre: `Échéance : ${d.titre}`, texte: DEPARTEMENTS[d.dep].nom, icone: '📁', dep: d.dep });
  for (const d of siege.directeurs)
    if (d.mission) {
      const m = MISSIONS.find((x) => x.id === d.mission!.id);
      evts.push({ id: `mis-${d.id}`, quand: d.mission.fin, titre: `Fin de mission : ${m?.titre}`, texte: d.nom, icone: '🧭', dep: d.dep });
    }
  return evts.sort((a, b) => a.quand - b.quand).slice(0, n);
}

// ---------------------------------------------------------------------------------------------------------
// Vie du siège : chaque jour, chaque semaine, chaque saison
// ---------------------------------------------------------------------------------------------------------

const ACTIONS_AUTONOMES: Record<Departement, [string, string]> = {
  cabinet: ['a coordonné les départements et préparé tes rendez-vous', 'a laissé passer un rendez-vous important'],
  operations: ['a traité les réclamations des clubs sur les règles', 'a tardé à homologuer plusieurs contrats'],
  arbitrage: ['a publié les rapports des deux dernières minutes', 'a désigné un arbitre inexpérimenté sur un gros match'],
  finances: ['a renégocié les assurances des contrats', 'a laissé filer une facture de prestataire'],
  medias: ['a obtenu plus d’affiches en prime time', 'a raté une négociation avec un diffuseur régional'],
  evenements: ['a réglé la logistique des matchs de la semaine', 'a programmé deux longs voyages d’affilée pour une équipe'],
  international: ['a signé un partenariat avec une fédération', 'a annulé un camp à l’étranger'],
  juridique: ['a réglé un litige entre deux franchises', 'a irrité le syndicat sur un point de règlement'],
  communication: ['a lancé une série de vidéos très vues', 'a publié un communiqué maladroit'],
};

/** Ce qu'un indicateur vise naturellement (suspense, stars, compétence du département). */
function cibles(ligue: Ligue, siege: Siege): Record<Indicateur, number> {
  const lignes = classementLigue(
    ligue.equipes,
    Object.values(ligue.resultats).filter((x) => x.phase === 'saison'),
  );
  const pcts = lignes.map((l) => (l.v + l.d ? l.v / (l.v + l.d) : 0.5));
  const moy = pcts.reduce((s, x) => s + x, 0) / Math.max(1, pcts.length);
  const ecart = Math.sqrt(pcts.reduce((s, x) => s + (x - moy) ** 2, 0) / Math.max(1, pcts.length));
  // Équilibre : un écart-type de 0,15 est normal en NBA ; plus serré, plus de suspense.
  const suspense = Math.max(-6, Math.min(6, (0.15 - ecart) * 60));
  const c = (dep: Departement) => (competenceDe(siege, dep) - 60) * 0.25;
  // Les propriétaires jugent les revenus par rapport à la tendance (+3,5 % par an), pas dans l'absolu.
  const attendu = 12_400 * 1.035 ** Math.max(0, ligue.saison - siege.mandat.debut + (siege.mandat.renouvellements ? 0 : 0));
  const revenus = Math.max(-8, Math.min(8, (siege.revenus / attendu - 1) * 80));
  // Les vraies audiences de la saison (1,5 M en moyenne sur les chaînes nationales, c'est la norme).
  const tele = Math.max(-5, Math.min(5, (moyenneNationale(ligue) / 1.5 - 1) * 20));
  const projets = (siege.ligues?.afrique ? 0 : siege.projets.afrique ? 3 : 0) + (siege.ligues?.europe ? 0 : siege.projets.europe ? 2 : 0);
  return {
    audience: 50 + c('medias') + suspense + tele,
    proprios: 50 + c('finances') + revenus,
    joueurs: 52 + c('juridique'),
    // Ta forme compte : un commissaire épuisé gère moins bien les crises et l'opinion le sent.
    image: 54 + c('communication') + Math.max(-2, Math.min(2, ((ligue.viePerso?.bienEtre ?? 60) - 55) / 8)),
    arbitrage: 50 + c('arbitrage'),
    mondial: 57 + c('international') + projets + bonusMondialTV(ligue) + bonusMondialLigues(ligue) + bonusMondialEtranger(ligue),
  };
}

function rapportHebdo(ligue: Ligue, siege: Siege): void {
  const now = instant(ligue);
  const chef = directeurDe(siege, 'cabinet');
  const avant = siege.historique[siege.historique.length - 1];
  const i = siege.indicateurs;
  const lignesInd = ORDRE_INDICATEURS.map((k) => {
    const d = avant ? i[k] - avant.valeurs[k] : 0;
    return `${INDICATEURS[k].icone} ${INDICATEURS[k].nom} : ${Math.round(i[k])}${Math.abs(d) >= 0.5 ? ` (${d > 0 ? '+' : ''}${d.toFixed(1).replace('.', ',')})` : ''}`;
  });
  const resultats = Object.values(ligue.resultats).filter((x) => x.phase === 'saison');
  const lignes = classementLigue(ligue.equipes, resultats);
  const ligueLignes =
    ligue.phase === 'saison' && lignes.length
      ? [
          `En tête : ${lignes
            .slice(0, 3)
            .map((l) => `${nomEq(ligue, l.equipeId)} (${l.v}-${l.d})`)
            .join(', ')}.`,
          `En bas : ${lignes
            .slice(-2)
            .map((l) => `${nomEq(ligue, l.equipeId)} (${l.v}-${l.d})`)
            .join(', ')}.`,
        ]
      : [];
  const blesses = topJoueurs(ligue, 30).filter((j) => j.blessure && !j.blessure.nom.startsWith('Repos'));
  if (blesses.length) ligueLignes.push(`Stars indisponibles : ${blesses.map((j) => `${j.nom} (${j.blessure!.nom.toLowerCase()})`).join(', ')}.`);
  const agenda = prochainsEvenements(ligue, 4).map((e) => `${libelleInstant(e.quand, false)} : ${e.titre}`);
  const ouverts = dossiersOuverts(ligue);
  const tele = [...lignesAudiencesSemaine(ligue), ...lignesDiffuseurs(ligue)];
  const inter = lignesLiguesInter(ligue);
  const rapport: Rapport = {
    id: `hebdo-${now}`,
    quand: now,
    titre: `Rapport de la semaine du ${libelleInstant(now - 6, false)}`,
    auteur: chef.interim ? 'Le cabinet' : `${chef.nom}, chef de cabinet`,
    sections: [
      { titre: 'Les indicateurs', lignes: lignesInd },
      ...(ligueLignes.length ? [{ titre: 'Sur les parquets', lignes: ligueLignes }] : []),
      ...(tele.length ? [{ titre: 'Audiences de la semaine', lignes: tele }] : []),
      ...(inter.length ? [{ titre: 'Ligues internationales', lignes: inter }] : []),
      { titre: 'Ce que les départements ont fait', lignes: siege.actionsSemaine?.length ? siege.actionsSemaine : ['Semaine calme.'] },
      {
        titre: 'Sur ton bureau',
        lignes: [
          ouverts.length ? `${ouverts.length} dossier${ouverts.length > 1 ? 's' : ''} à trancher.` : 'Aucun dossier en attente.',
          ...agenda.map((x) => `À venir — ${x}`),
        ],
      },
    ],
  };
  ajouterRapport(siege, rapport);
  siege.actionsSemaine = [];
  siege.dernierRapport = now;
  siege.historique.push({ quand: now, valeurs: { ...i }, revenus: siege.revenus });
  if (siege.historique.length > 300) siege.historique.splice(0, siege.historique.length - 300);
  notifier(ligue, {
    cat: 'siege',
    titre: '🗂️ Rapport de la semaine',
    texte: `${rapport.auteur} : ${ouverts.length} dossier(s) en attente.`,
    page: 'rapports',
    pageId: rapport.id,
  });
}

function tirerDossiers(ligue: Ligue, siege: Siege, resultats: ResultatMatch[], rng: Aleatoire): void {
  const now = instant(ligue);
  const ouverts = dossiersOuverts(ligue).length;
  if (ouverts >= 5) return;
  const d = dateDuJour(ligue, ligue.jour);
  const mois = d.getUTCMonth() + 1;
  if (ligue.phase === 'saison') {
    if (mois === 11 || (mois === 12 && d.getUTCDate() < 10)) dossierNoel(ligue, siege, rng);
    if (ligue.jour >= 45) dossierAllStar(ligue, siege, rng);
    if (ligue.jour >= 110 && rng.chance(0.04)) dossierTanking(ligue, siege, rng);
    if (ligue.jour >= 20 && rng.chance(0.03)) dossierRepos(ligue, siege, rng);
    if (ligue.jour >= 30 && rng.chance(0.015)) dossierPartage(ligue, siege, rng);
    if (ligue.jour >= 60 && rng.chance(0.015)) dossierTaxe(ligue, siege, rng);
    if (ligue.jour >= 15 && rng.chance(0.012)) dossierStreaming(ligue, siege, rng);
    if (ligue.jour >= 25 && rng.chance(0.012)) dossierDiffuseur(ligue, siege, rng);
    if (ligue.jour >= 10 && rng.chance(0.012)) dossierNBACares(ligue, siege, rng);
    if (ligue.jour >= 70 && rng.chance(0.01)) dossierAfrique(ligue, siege, rng);
    if (ligue.jour >= 90 && rng.chance(0.008)) dossierEurope(ligue, siege, rng);
    if (rng.chance(0.012)) dossierCritique(ligue, siege, rng);
    if (ligue.jour >= 40 && rng.chance(0.004)) dossierParis(ligue, siege, rng);
  }
  if (ligue.phase === 'saison' || ligue.phase === 'playoffs') {
    for (const r of resultats) {
      const bagarres = siege.vus.filter((c) => c.startsWith('bagarre')).length;
      if (bagarres < 3 && rng.chance(0.0016 * (r.phase === 'playoffs' ? 2 : 1))) dossierAltercation(ligue, siege, rng, r);
      const ecart = Math.abs(r.scoreDom - r.scoreExt);
      if (ecart <= 2 && rng.chance(r.phase === 'playoffs' ? 0.25 : 0.03)) dossierArbitrage(ligue, siege, rng, r);
    }
  }
  void now;
}

function expirerDossiers(ligue: Ligue, _siege: Siege, tout = false): void {
  const now = instant(ligue);
  for (const d of dossiersOuverts(ligue)) if (tout || d.echeance < now) deciderDossier(ligue, d.id, d.recommandation, true);
}

function semaineDepartements(ligue: Ligue, siege: Siege, rng: Aleatoire): void {
  const cib = cibles(ligue, siege);
  for (const k of ORDRE_INDICATEURS) {
    const v = siege.indicateurs[k];
    siege.indicateurs[k] = borne(v + (cib[k] - v) * 0.045 + rng.normale(0, 0.5));
  }
  const actions: string[] = [];
  for (const d of siege.directeurs) {
    if (d.dep === 'cabinet' || d.interim || !rng.chance(0.35)) continue;
    const bien = rng.chance(0.35 + d.competence / 160);
    const k = (Object.keys(DEP_INDICATEUR) as Indicateur[]).find((x) => DEP_INDICATEUR[x] === d.dep);
    if (k) siege.indicateurs[k] = borne(siege.indicateurs[k] + (bien ? 0.6 : -0.6));
    actions.push(`${DEPARTEMENTS[d.dep].icone} ${d.nom} ${ACTIONS_AUTONOMES[d.dep][bien ? 0 : 1]}.`);
  }
  siege.actionsSemaine = [...(siege.actionsSemaine ?? []), ...actions];
  // Moral : un directeur dont l'avis est souvent ignoré finit par partir.
  for (const d of siege.directeurs) {
    if (d.interim) continue;
    d.moral = borne(d.moral + (70 - d.moral) * 0.02);
    if (d.moral < 22 && rng.chance(0.25)) {
      const nom = d.nom;
      siege.directeurs[siege.directeurs.indexOf(d)] = {
        ...d,
        id: `interim-${d.dep}-${instant(ligue)}`,
        nom: 'Poste vacant',
        interim: true,
        mission: undefined,
        competence: 42,
        salaire: 0,
      };
      notifier(ligue, {
        cat: 'siege',
        titre: `${nom} démissionne`,
        texte: `${nom} (${DEPARTEMENTS[d.dep].nom}) quitte le siège : « Mes avis n’étaient jamais écoutés. » Le cabinet assure l’intérim ; recrute un remplaçant.`,
        page: 'siege',
      });
    }
  }
}

/** Une journée au siège (appelée après chaque journée simulée en mode Commissaire). */
export function journeeSiege(ligue: Ligue, resultats: ResultatMatch[]): void {
  const siege = siegeDe(ligue);
  if (siege.mandat.limoge) return;
  journeeCalendrier(ligue);
  if (siege.saisonVus !== ligue.saison) {
    siege.saisonVus = ligue.saison;
    siege.vus = siege.vus.filter((c) => !c.includes(String(ligue.saison - 1)) || c.startsWith('allstar'));
  }
  const rng = rngDe(ligue, `jour-${instant(ligue)}`);
  const now = instant(ligue);
  enregistrerAudiences(ligue, resultats);
  expirerDossiers(ligue, siege);
  journeeTV(ligue);
  journeeExpansion(ligue);
  for (const d of siege.directeurs) if (d.mission && d.mission.fin <= now) terminerMission(ligue, siege, d, rng);
  tirerDossiers(ligue, siege, resultats, rng);
  // Agenda du jour.
  for (const e of siege.agenda)
    if (!e.fait && e.quand <= now) {
      e.fait = true;
      if (e.quand === now) notifier(ligue, { cat: 'siege', titre: `${e.icone} ${e.titre}`, texte: e.texte, page: 'agenda' });
    }
  if (siege.dernierRapport === undefined || now - siege.dernierRapport >= 7) {
    semaineAudiences(ligue);
    semaineTV(ligue);
    semaineLiguesInter(ligue);
    semaineDepartements(ligue, siege, rng);
    rapportHebdo(ligue, siege);
  }
  if (siege.dernierePhase !== ligue.phase) {
    if (ligue.phase === 'terminee') {
      semaineLiguesInter(ligue);
      finDeSaisonSiege(ligue, siege);
    }
    siege.dernierePhase = ligue.phase;
  }
}

/** Coup d'envoi d'une saison : agenda, budget remis à zéro. */
export function debutSaisonSiege(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  expirerDossiers(ligue, siege, true);
  siege.depenses = 0;
  siege.revenusDebut = siege.revenus;
  tvDe(ligue);
  construireAgenda(ligue, siege);
  alertesContratsTV(ligue);
  debutSaisonExpansion(ligue);
  calendrierSiege(ligue);
  notifier(ligue, {
    cat: 'siege',
    titre: `🗓️ Le calendrier ${ligue.saison - 1}-${String(ligue.saison).slice(2)} est prêt`,
    texte: `${directeurDe(siege, 'evenements').nom} te présente sa proposition : regarde-la, demande des changements ou déplace des matchs, puis valide-la avant le coup d’envoi.`,
    page: 'calendriersiege',
  });
  const e = etrangerDe(ligue);
  notifier(ligue, {
    cat: 'siege',
    titre: `✈️ Matchs à l’étranger : ${e.candidates.length} villes candidates`,
    texte: `Ton directeur de l’international : ${e.candidates
      .slice(0, 4)
      .map((c) => villeEtranger(c.ville)?.ville)
      .join(', ')}… veulent accueillir un match. Choisis combien de matchs, les villes et les affiches.`,
    page: 'etranger',
  });
  siege.dernierePhase = ligue.phase;
  if (siege.dernierRapport === undefined) siege.dernierRapport = instant(ligue);
}

/** Ouverture de l'été : dossiers de l'été, candidats, fins de contrat. */
export function eteSiege(ligue: Ligue): void {
  const siege = siegeDe(ligue);
  if (siege.mandat.limoge) return;
  const rng = rngDe(ligue, `ete-${ligue.saison}`);
  expirerDossiers(ligue, siege, true);
  genererCandidats(ligue, siege);
  // Contrats des directeurs qui arrivent à échéance : ceux qui sont contents restent (prolongés d'un an), les autres partent.
  for (const d of siege.directeurs) {
    if (d.interim || d.finContrat >= ligue.saison) continue;
    if (d.moral >= 45) {
      d.finContrat = ligue.saison + 1;
      d.salaire = Math.round(d.salaire * 1.05 * 10) / 10;
    } else {
      notifier(ligue, {
        cat: 'siege',
        titre: `${d.nom} ne renouvelle pas`,
        texte: `Son contrat est terminé : le poste de ${DEPARTEMENTS[d.dep].poste.toLowerCase()} est vacant.`,
        page: 'siege',
      });
      siege.directeurs[siege.directeurs.indexOf(d)] = {
        ...d,
        id: `interim-${d.dep}-${instant(ligue)}`,
        nom: 'Poste vacant',
        interim: true,
        mission: undefined,
        competence: 42,
        salaire: 0,
      };
    }
  }
  for (const d of siege.directeurs) if (!d.interim) d.age++;
  eteExpansion(ligue);
  dossierPlafond(ligue, siege, rng);
  if (rng.chance(0.6)) dossierSante(ligue, siege, rng);
}

/** Évaluation du Board à la fin de chaque saison ; à la fin du mandat, vote de renouvellement. */
/** Fin de saison : les contrats de la direction qui se terminent, à prolonger avant l'été. */
function dossierContratsDirection(ligue: Ligue, siege: Siege): void {
  const fins = siege.directeurs.filter((d) => !d.interim && d.finContrat <= ligue.saison);
  if (!fins.length) return;
  const contents = fins.filter((d) => d.moral >= 55);
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `contrats-direction-${ligue.saison}`,
      dep: 'cabinet',
      titre: `👔 ${fins.length} contrat(s) de ta direction se terminent`,
      texte: `Ton chef de cabinet : les contrats de ${fins.map((d) => `${d.nom} (${DEPARTEMENTS[d.dep].poste.toLowerCase()})`).join(', ')} se terminent cet été. Tu peux prolonger maintenant, ou décider un par un sur la page Équipe de direction (renvoyer quelqu’un en fin de contrat ne coûte qu’une petite indemnité). Sans décision, ceux qui sont contents restent un an de plus et les autres partent.`,
      echeance: instant(ligue) + 30,
      options: [
        { libelle: 'Je décide un par un (page Équipe de direction)', effets: {} },
        ...(contents.length
          ? [
              {
                libelle: `Prolonger ceux qui sont satisfaits (${contents.length}) pour deux ans`,
                effets: {},
                actions: [{ type: 'prolongerDirection' as const, qui: 'satisfaits' as const }],
              },
            ]
          : []),
        { libelle: 'Prolonger tout le monde pour deux ans', effets: {}, actions: [{ type: 'prolongerDirection' as const, qui: 'tous' as const }] },
      ],
    },
    rngDe(ligue, `contrats-${ligue.saison}`),
  );
}

function finDeSaisonSiege(ligue: Ligue, siege: Siege): void {
  dossierContratsDirection(ligue, siege);
  // Revenus de la saison écoulée : croissance naturelle, audiences et popularité mondiale (en plus des décisions prises).
  const i = siege.indicateurs;
  const bilanTele = finSaisonAudiences(ligue);
  const lignesTV = finSaisonTV(ligue);
  // Les contrats TV et les ligues internationales ont leurs propres montants ; le reste (billetterie, sponsors,
  // produits dérivés) grandit avec les audiences et la popularité mondiale.
  const fixes = totalTV(ligue) + Object.values(siege.ligues ?? {}).reduce((s, li) => s + (li?.revenus ?? 0), 0);
  const naturelle = 0.03 + (i.audience - 50) * 0.0012 + (i.mondial - 58) * 0.0008 + (competenceDe(siege, 'finances') - 60) * 0.0004;
  siege.revenus = Math.round(fixes + Math.max(0, siege.revenus - fixes) * (1 + naturelle));
  const prec = siege.revenusDebut ?? siege.revenus;
  const croissance = (siege.revenus - prec) / Math.max(1, prec);
  // Indicateurs moyens et revenus dans la tendance (+3,5 %) : 50/100.
  const note = Math.round(confiance(ligue) + Math.max(-8, Math.min(8, (croissance - 0.035) * 250)));
  const depassement = budgetRestant(siege) < 0;
  const noteFinale = note - (depassement ? 5 : 0);
  let verdict: string;
  if (noteFinale >= 68) verdict = 'Excellente saison : le Board est ravi.';
  else if (noteFinale >= 56) verdict = 'Bonne saison : le Board te fait confiance.';
  else if (noteFinale >= 45) verdict = 'Saison mitigée : le Board attend mieux.';
  else verdict = 'Mauvaise saison : le Board s’impatiente.';
  if (depassement) verdict += ' Le budget du siège a été dépassé.';
  const m = siege.mandat;
  const dernieres = [...m.evaluations.slice(-1).map((e) => e.note), noteFinale];
  if (dernieres.length >= 2 && dernieres.every((n) => n < 42)) {
    m.limoge = true;
    verdict = 'Vote de défiance : le Board of Governors met fin à ton mandat.';
  } else if (ligue.saison >= m.fin) {
    const ok = noteFinale >= 50;
    if (ok) {
      m.fin = ligue.saison + 5;
      m.renouvellements++;
      verdict += ` Mandat renouvelé jusqu’en ${m.fin}.`;
    } else {
      m.limoge = true;
      verdict += ' Le Board ne renouvelle pas ton mandat.';
    }
  }
  m.evaluations.push({ saison: ligue.saison, note: noteFinale, verdict });
  paieCommissaire(ligue, noteFinale);
  ajouterRapport(siege, {
    id: `board-${ligue.saison}`,
    quand: instant(ligue),
    titre: `Évaluation du Board of Governors — saison ${ligue.saison}`,
    auteur: 'Le président du Board of Governors',
    sections: [
      { titre: `Note : ${noteFinale}/100`, lignes: [verdict] },
      {
        titre: 'Ce qu’ils regardent',
        lignes: [...etatDesLieux(ligue, siege), `Croissance des revenus : ${(croissance * 100).toFixed(1).replace('.', ',')} %.`],
      },
      ...(bilanTele
        ? [
            {
              titre: 'Audiences de la saison',
              lignes: [
                `Moyenne des matchs nationaux : ${millions(bilanTele.moyenneNationale)} de téléspectateurs (${bilanTele.matchsNationaux} matchs).`,
                ...(bilanTele.finales ? [`Finales ${LIGUE} : ${millions(bilanTele.finales)} en moyenne.`] : []),
              ],
            },
          ]
        : []),
      ...(lignesTV.length ? [{ titre: 'Droits TV', lignes: lignesTV }] : []),
    ],
  });
  notifier(ligue, { cat: 'siege', titre: `🎩 Évaluation du Board : ${noteFinale}/100`, texte: verdict, page: 'rapports', pageId: `board-${ligue.saison}` });
}

/** Lobby du commissaire auprès des propriétaires (vote des règles). */
export function poidsPolitique(ligue: Ligue): number {
  const siege = ligue.siege;
  if (!siege) return 0;
  return (siege.indicateurs.proprios - 50) / 120 + (competenceDe(siege, 'juridique') - 60) / 300;
}

/** Note de « confiance » affichée en permanence (sur 100). */
export function confiance(ligue: Ligue): number {
  const i = ligue.siege?.indicateurs;
  if (!i) return 50;
  return Math.round(i.proprios * 0.4 + i.audience * 0.15 + i.image * 0.15 + i.joueurs * 0.15 + i.arbitrage * 0.075 + i.mondial * 0.075);
}

/** Lignes du rapport de la semaine sur NBA Europe et NBA Africa. */
function lignesLiguesInter(ligue: Ligue): string[] {
  const lignes: string[] = [];
  for (const li of Object.values(ligue.siege?.ligues ?? {})) {
    if (!li) continue;
    const cfg = CONFIG_INTER[li.id];
    if (li.etape === 'consultations') {
      const m = li.clubs.filter((x) => x.statut === 'membre').length;
      lignes.push(`${cfg.icone} ${cfg.nom} : consultations en cours, ${m} club(s) engagé(s) sur ${cfg.min} nécessaires.`);
    } else if (li.etape === 'active' && li.courante?.saison === ligue.saison) {
      const s = li.courante;
      const cl = classementInter(li);
      if (s.phase === 'reguliere' && s.journee > 0)
        lignes.push(
          `${cfg.icone} ${cfg.nom}, journée ${s.journee}/${s.calendrier.length} : en tête, ${cl
            .slice(0, 3)
            .map((l) => `${nomClub(li, l.id)} (${l.v}-${l.d})`)
            .join(', ')}.`,
        );
      else if (s.phase === 'terminee' && s.champion) lignes.push(`${cfg.icone} ${cfg.nom} : ${nomClub(li, s.champion)} champion.`);
      else if (s.quarts) lignes.push(`${cfg.icone} ${cfg.nom} : quarts de finale joués, Final Four à venir.`);
    }
  }
  return lignes;
}
