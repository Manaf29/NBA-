import { ANCIEN_NOM_LIGUE, LIGUE, NOM_LIGUE_DEFAUT } from './marque';
// État d'une partie (la « ligue ») et déroulement de la saison :
// saison régulière, play-in, playoffs, puis passage à la saison suivante.

import { annoncesDebutSaison } from './projets';
import { part3Attendue, recalerPart3 } from './notes';
import { genererOffresSelection, type EtatSelection } from './selection';
import { conclureVentes, ouvrirVentes, prendreEquipeExpansion, type EtatRachats } from './rachat';
import { actusDebutSaison, actusFinDeSaison, corrigerSaisonActus, genererActualites, publier, type Actu } from './actualites';
import { appliquerCauserie, bonusCapitaine, etatGroupe, type EtatGroupe } from './groupe';
import type { TrainingCamp } from './trainingcamp';
import { prolongationAutomatique, rappelEcheance } from './carriereGM';
import { eteViePerso, journeeViePerso, paieFinDeSaison, type ViePerso } from './vieperso';
import { preparerReunionAnnuelle, tenirReunionAnnuelle, type ReunionAnnuelle } from './commissaire';
import { creerSiege, debutSaisonSiege, eteSiege, journeeSiege } from './siege';
import { reglagesCalendrier } from './calendrierSiege';
import { humeurApresMatch, journeeVestiaire, type EtatVestiaire } from './vestiaire';
import { apresJourneePresse, conferenceDebutSaison, expirerConferences, type EtatPresse } from './presse';
import {
  FATIGUE_MATCH,
  RISQUE_BLESSURE,
  ajustementAssistant,
  bonusCharge,
  bonusEntrainement,
  bonusGLeague,
  entrainement,
  intensiteActuelle,
  modeDuMatch,
  noteAssistants,
  progresCibles,
  seanceDuJour,
  jourDeRepos,
  reposDuJour,
  saisonFinie,
  journeeVacances,
  type Entrainement,
} from './entrainement';
import { intronisations, type Intronise, type Scrutin } from './halloffame';
import {
  INFOS_COMPETITION,
  appliquerEffetsInternationaux,
  basculerCompetition,
  disputerTournoi,
  preparerTournois,
  type Competition,
  type EtatInternational,
  annoncerPreconvocations,
} from './international';
import { journeeGLeague, type EtatGLeague } from './gleague';
import { finDeSaisonCoachs, intersaisonCoachs, type RegistreCoachs } from './coachsia';
import { jourAllStar, journeeAllStar, jouerAllStar, type AllStar, type PrepAllStar } from './allstar';
import { archiverSaison, calculerAwards, type LigneCarriere, type ResultatAward } from './awards';
import { notifier, rappelContrats } from './notifications';
import { activerExpansion, avancerExpansion, equipesExpansion, expansionEnAttente, realigner, type EtatExpansion, type OptionsExpansion } from './expansion';
import { accepterOffre, budgetStaffPour, creerProprio, debutSaisonProprio, evaluerSaison, nouveauBudget, type Emploi, type Proprio } from './proprio';
import { genererCalendrier, type FormatSaison, type MatchPrevu } from './calendrier';
import { classementConference, classementLigue } from './classement';
import { chargerJoueurs, EQUIPES_SOURCE } from './donnees';
import { appliquerAjustement, generalCalcule, type Ajustements } from './editeur';
import { ajustementPoints, etalonLigue, simulerMatch, type EtalonLigue, type Intervention } from './match';
import type { Difficulte } from './trades';
import { contratInitial, EFFECTIF_MAX } from './contrats';
import { avancerStaff, directiveStaff, noteStaff, staffInitial, type MembreStaff } from './staff';
import { debutSaisonSalles, enregistrerAffluence, intersaisonSalles, journeeSalles } from './salles';
import { attribuerNumeros, journeeMaillots, maillotsApresRetraites } from './maillots';
import { finDeSaisonGMs, intersaisonReconversions, reconversions } from './reconversion';
import { attributCoach, bilanSaisonCoach, bonusTactique, coachParDefaut, type Coach } from './coach';
import { ouvrirFreeAgency, signaturesIAEnSaison, terminerFreeAgency, type EtatFreeAgency } from './freeagency';
import { initialiserChoix, renouvelerChoix, revoirFranchisePlayers, rngTrades, tradesIA, type ChoixFutur } from './trades';
import { actusProspects } from './prospectsMedias';
import {
  agentsLibresDepart,
  draftAutomatique,
  draftEnCours,
  majBigBoard,
  reequilibrerClassesEnCours,
  type ClasseDraft,
  type DraftArchivee,
  type EtatDraft,
  type SystemeLoterie,
} from './draft';
import {
  AGENT_LIBRE,
  affilieA,
  ajusterEffectifs,
  excedentEffectif,
  respecterPlancher,
  avancerContrats,
  completerTwoWay,
  annoncerRetraitesEte,
  departsEtranger,
  finsDeContrat,
  optionsDeContrat,
  retoursEtranger,
  marcheAgentsLibres,
  retraites,
  type Retraite,
  type Transaction,
} from './intersaison';
import { publierPrevisions, type Previsions } from './previsions';
import { enregistrerRecords } from './records';
import { evoluerCoach } from './evolutionCoach';
import {
  biaisPerformance,
  correctionJoueur,
  correctionNiveau,
  correctionProfondeur,
  DERIVE_MAX,
  equilibrerNotes,
  faireEvoluer,
  niveauLigue,
  niveauProfondeur,
  type BilanEvolutions,
} from './progression';
import { corrigerLadders, publierRecompenses, type Ladder, type Recompense } from './recompenses';
import { Aleatoire, hacher } from './rng';
import { ajusterContre, tactiqueAuto, type PlanTactique, type Tactique } from './tactiques';
import type { Conference, Equipe, Joueur, LigneStats, PhaseMatch, Poste, ResultatMatch, StatsCumul } from './types';

export const VERSION_SAUVEGARDE = 11;

export type Phase = 'saison' | 'playin' | 'playoffs' | 'terminee' | 'intersaison';

export interface MatchCalendrier extends MatchPrevu {
  phase: PhaseMatch;
  /** pour les playoffs : série concernée ; pour le play-in : identifiant du match */
  serieId?: string;
}

export interface MatchPlayIn {
  id: string;
  conference: Conference;
  type: '7-8' | '9-10' | 'decisif';
  domicile: string;
  exterieur: string;
  vainqueur?: string;
}

export interface Serie {
  id: string;
  tour: 1 | 2 | 3 | 4;
  conference: Conference | 'Finale';
  haut: string; // a l'avantage du terrain
  bas: string;
  seedHaut: number;
  seedBas: number;
  vHaut: number;
  vBas: number;
  /** victoires nécessaires (3 : série en 5 matchs, 4 : en 7) ; absent = 4 (anciennes parties) */
  aGagner?: number;
  matchs: string[];
  vainqueur?: string;
  /** MVP de la série (finales de conférence et Finales NBA) */
  mvp?: string;
}

export type FormatPlayoffs = '5577' | '7777';
export const LIBELLE_FORMAT_PLAYOFFS: Record<FormatPlayoffs, string> = {
  '5577': '1er tour et demi-finales de conférence en 5 matchs, finales de conférence et Finales en 7',
  '7777': 'Tous les tours en 7 matchs',
};

/** Victoires nécessaires pour gagner une série de ce tour. */
export function victoiresSerie(ligue: Ligue, tour: number): number {
  const f = ligue.reglages?.formatPlayoffs ?? '5577';
  return f === '5577' && tour <= 2 ? 3 : 4;
}
export const aGagner = (s: Serie) => s.aGagner ?? 4;

/** Bilan d'une équipe archivé en fin de saison (les champs facultatifs manquent dans les vieilles sauvegardes). */
export interface BilanArchive {
  v: number;
  d: number;
  conference?: string;
  division?: string;
  /** rang dans la conférence */
  rang?: number;
  /** 1re de sa division */
  champDivision?: boolean;
  /** résultat des playoffs (« Champion », « Finale »…) */
  resultat?: string;
  coach?: string;
  /** points marqués et encaissés par match en saison régulière */
  pts?: number;
  contre?: number;
  /** plus longues séries de victoires et de défaites de la saison régulière */
  serieV?: number;
  serieD?: number;
}

export interface Palmares {
  saison: number;
  champion: string;
  finaliste: string;
  meilleurBilan: string;
  /** MVP des Finales */
  mvpFinales?: string;
  /** MVP des finales de conférence (trophées Larry Byrd à l'Est, Majik Johnsen à l'Ouest) */
  mvpConference?: Partial<Record<Conference, string>>;
}

export interface Ligue {
  /** L'ancien nom de la ligue a été remplacé dans les textes de cette partie. */
  nomLigueAJour?: boolean;
  /** Salles de chaque club (affluence, billetterie) et projets (rénovation, nouvelle salle, déménagement). */
  salles?: import('./salles').EtatSalles;
  /** Joueurs retraités qui font carrière dans le basket (coach, GM, assistant, dirigeant). */
  reconversions?: Record<string, import('./reconversion').Reconversion>;
  /** Maillots retirés pendant la partie et cérémonies prévues. */
  maillots?: import('./maillots').EtatMaillots;
  /** Franchise player de chaque club (null : aucun) ; revu à chaque début de saison. */
  franchise?: Record<string, { joueurId: string | null; depuis: number }>;
  /** GM des équipes de l'IA. */
  gmsIA?: Record<string, import('./reconversion').DirigeantIA>;
  /** Toutes les drafts jouées dans la partie (choix, joueurs, note à la draft). */
  historiqueDrafts?: DraftArchivee[];
  /** première saison de la partie */
  saisonInitiale?: number;
  /** Joueurs partis jouer hors de la NBA (non draftés, agents libres) : suivis, ils peuvent revenir. */
  etranger?: Record<string, { joueur: Joueur; depuis: number; ou: string }>;
  version: number;
  id: string;
  creeLe: string;
  majLe: string;
  saison: number; // 2027 = saison 2026-27
  /** id de ton équipe ; '' en mode Commissaire (tu ne diriges aucune équipe) */
  equipeJoueur: string;
  /** mode de jeu : GM (par défaut) ou Commissaire de la ligue */
  mode?: 'gm' | 'commissaire';
  /** le siège de la ligue (mode Commissaire) */
  siege?: import('./siege').Siege;
  equipes: Equipe[];
  joueurs: Record<string, Joueur>;
  jour: number;
  dateDebut: string;
  phase: Phase;
  calendrier: MatchCalendrier[];
  resultats: Record<string, ResultatMatch>;
  stats: { saison: Record<string, StatsCumul>; playoffs: Record<string, StatsCumul> };
  playin: MatchPlayIn[];
  series: Serie[];
  seeds: Record<string, number>;
  champion?: string;
  dernierMatch: Record<string, number>;
  graine: number;
  palmares: Palmares[];
  recompenses: Recompense[];
  ladders: Ladder[];
  /** Progressions et déclins de chaque intersaison (les plus récents à la fin). */
  evolutions: BilanEvolutions[];
  /** Prévisions de début de saison des médias. */
  previsions: Previsions[];
  /** Retraites, prolongations, signatures, départs… */
  transactions: Transaction[];
  retraites: Retraite[];
  /** Draft de l'année (gardée jusqu'à la suivante pour consulter les résultats). */
  draft?: EtatDraft;
  reglages?: {
    loterie?: SystemeLoterie;
    format?: FormatSaison;
    deadline?: number;
    playin?: boolean;
    formatPlayoffs?: FormatPlayoffs;
    blessures?: boolean;
    difficulte?: Difficulte;
  };
  /** Free agency de l'été (phase « intersaison »). */
  freeAgency?: EtatFreeAgency;
  /** Choix de draft des 4 prochaines années et leur propriétaire (échangeables). */
  choix: ChoixFutur[];
  /** Niveau des 150 meilleurs joueurs au début de la partie : la référence contre l'inflation des notes. */
  niveauReference: number;
  /** Tactiques choisies par toi (les équipes de l'IA choisissent la leur à chaque match). */
  tactiques?: Record<string, Tactique>;
  /** mes plans de jeu enregistrés (tactique + cinq + minutes), à recharger selon l'adversaire */
  plansTactiques?: PlanTactique[];
  /** nom du dernier plan chargé ou enregistré */
  planActif?: string;
  /** Ton personnage (GM et head coach). */
  coach: Coach;
  /** Staff de ton club. */
  staff: MembreStaff[];
  /** Budget annuel du staff accordé par le proprio. */
  budgetStaff: number;
  /** Ton proprio : vision, objectif de la saison, confiance. */
  proprio?: Proprio;
  /** Offres d'emploi d'autres clubs (après un renvoi ou une saison réussie). */
  emploi?: Emploi;
  /** Ton contrat de GM (salaire, durée), renégocié à l'échéance. */
  contratGM?: import('./carriereGM').ContratGM;
  /** Entraînement, délégation des matchs. */
  entrainement?: Entrainement;
  /** Expansion à 32 équipes (Las Vegas et Seattle). */
  expansion?: EtatExpansion;
  /** Awards de fin de saison (toutes les saisons), avec le détail des votes. */
  awards?: ResultatAward[];
  /** Historique de carrière de chaque joueur (une ligne par saison), gardé après la retraite. */
  carrieres?: Record<string, LigneCarriere[]>;
  /** Bilans de chaque équipe, saison par saison. */
  bilansSaisons?: { saison: number; bilans: Record<string, BilanArchive> }[];
  /** Cérémonie des awards déjà vue (saison). */
  ceremonieVue?: number;
  /** Mode Commissaire : résultats des votes des awards validés par le commissaire (saison). */
  awardsValides?: number;
  /** annonces All-Star de la saison (titulaires, remplaçants, ton vote) */
  allStarPrep?: PrepAllStar;
  /** nombre de transactions déjà annoncées dans les actualités */
  transactionsPubliees?: number;
  /** boîte de réception (tout ce qui touche ton équipe) */
  notifications?: import('./notifications').Notif[];
  /** où tu t'es arrêté dans la cérémonie en cours (pour la reprendre) */
  ceremoniePos?: { saison: number; index: number };
  /** All-Star Weekends (un par saison). */
  allStar?: AllStar[];
  /** Hall of Fame : intronisés et derniers scrutins. */
  hallOfFame?: Intronise[];
  /** coachs des équipes de l'IA (carrières, Hall of Fame des coachs) */
  coachsIA?: RegistreCoachs;
  /** compétitions internationales de l'été */
  international?: EtatInternational;
  /** G-League (équipes affiliées) */
  gLeague?: EtatGLeague;
  /** cote particulière de certains joueurs dans les échanges, jusqu'à une saison */
  cotes?: Record<string, { bonus: number; jusqua: number }>;
  /** clubs qui suivent un joueur de près : ils lui donnent plus de valeur (facteur) dans un échange */
  interets?: { equipeId: string; joueurId: string; facteur: number }[];
  /** salaires garantis de joueurs coupés, encore comptés dans la masse salariale */
  salairesMorts?: import('./contrats').SalaireMort[];
  /** ton poste en sélection nationale (étape 7b) */
  selectionCoach?: EtatSelection;
  /** matchs de présaison de ton équipe */
  presaison?: Presaison;
  /** tes matchs des saisons passées (feuilles de match comprises) */
  archiveMatchs?: { cle: string; saison: number; date: string; r: ResultatMatch }[];
  /** Avant le coup d'envoi : draft d'expansion, training camp, présaison, réunion. Absent une fois la saison lancée. */
  preparation?: Preparation;
  /** franchises à vendre, ta part si tu es propriétaire */
  rachats?: EtatRachats;
  /** classe de la prochaine draft, suivie par les médias pendant la saison */
  classeDraft?: ClasseDraft;
  /** records sur un match (ligue et perso), tenus à jour après chaque match */
  records?: import('./records').Records;
  /** joueurs mis en favoris (⭐) par toi, pour les retrouver vite */
  favoris?: string[];
  scrutinsHof?: Scrutin[];
  /** Fil d'actualités de la ligue (les plus anciennes au début). */
  actualites?: Actu[];
  /** grands moments déjà annoncés en plein écran (« playoffs-2028 »…) */
  annoncesVues?: string[];
  /** corrections ponctuelles déjà appliquées à cette partie (une seule fois chacune) */
  correctifs?: string[];
  /** joueurs qui ont annoncé que la saison serait leur dernière (tournée d'adieu), par saison */
  dernieresSaisons?: Record<number, string[]>;
  /** ville du All-Star Weekend de chaque saison, fixée une fois choisie */
  hotesAllStar?: Record<number, string>;
  /** Conférences de presse en attente, historique et pronostics. */
  presse?: EtatPresse;
  /** Vestiaire : promesses faites aux joueurs, entretiens. */
  vestiaire?: EtatVestiaire;
  /** Vie du groupe : réunion de rentrée, capitaine, causeries. */
  groupe?: EtatGroupe;
  /** Training camps des derniers étés. */
  camps?: TrainingCamp[];
  /** Agents libres testés au camp : leur potentiel est connu exactement. */
  campReveles?: string[];
  /** Réunions annuelles des propriétaires (votes des règles). */
  reunionsAnnuelles?: ReunionAnnuelle[];
  /** Vie perso du coach : argent, biens, placements, bien-être, vacances. */
  viePerso?: ViePerso;
}

const DEBUT_SAISON: Record<number, string> = { 2027: '2026-10-20' };

export function dateDuJour(ligue: Pick<Ligue, 'dateDebut'>, jour: number): Date {
  const d = new Date(ligue.dateDebut + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + jour);
  return d;
}

export function formaterDate(ligue: Pick<Ligue, 'dateDebut'>, jour: number, court = false, annee = false): string {
  return dateDuJour(ligue, jour).toLocaleDateString('fr-FR', {
    weekday: court ? undefined : 'short',
    day: 'numeric',
    month: court ? 'short' : 'long',
    year: annee ? 'numeric' : undefined,
    timeZone: 'UTC',
  });
}

export function nomSaison(saison: number): string {
  return `${saison - 1}-${String(saison).slice(2)}`;
}

/** Met à niveau une sauvegarde d'une version précédente. */
/**
 * Partie de Manaf (Las Vegas, 2028-29) : Golden State suit Julius Randle de près, une seule fois, pour rendre possible
 * l'échange contre Yaxel Lendeborg. L'intérêt disparaît dès que l'un des deux change de club.
 */
function interetGoldenState(l: Ligue): void {
  if (l.interets || l.equipeJoueur !== 'LVG' || l.saison !== 2029) return;
  if (l.joueurs['julius-randle']?.equipeId !== 'LVG' || l.joueurs['yaxel-lendeborg']?.equipeId !== 'GSW') return;
  l.interets = [{ equipeId: 'GSW', joueurId: 'julius-randle', facteur: 2.05 }];
}

/** Même partie : Julius Randle, All-Star et MVP des finales de conférence 2028, garde une cote plus haute. Lui seul. */
function coteRandle(l: Ligue): void {
  if (l.cotes || l.equipeJoueur !== 'LVG' || !l.joueurs['julius-randle']) return;
  if (!l.palmares.some((p) => p.saison === 2028 && p.mvpConference?.Ouest === 'julius-randle')) return;
  l.cotes = { 'julius-randle': { bonus: 0.3, jusqua: 2030 } };
}

/** Remplace l'ancien nom de la ligue dans les textes déjà écrits (messages, articles, palmarès), une seule fois par partie. */
function renommerAncienneLigue(l: Ligue): void {
  if (l.nomLigueAJour) return;
  l.nomLigueAJour = true;
  const mot = new RegExp(`\\b${ANCIEN_NOM_LIGUE}\\b`, 'g');
  const parcourir = (o: Record<string, unknown>) => {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (typeof v === 'string') {
        if (v.includes(ANCIEN_NOM_LIGUE)) o[k] = v.replace(mot, NOM_LIGUE_DEFAUT);
      } else if (v && typeof v === 'object') parcourir(v as Record<string, unknown>);
    }
  };
  parcourir(l as unknown as Record<string, unknown>);
}

export function migrerLigue(l: Ligue): Ligue {
  interetGoldenState(l);
  coteRandle(l);
  renommerAncienneLigue(l);
  if (l.version < 2) {
    l.recompenses ??= [];
    l.ladders ??= [];
    l.version = 2;
  }
  if (l.version < 3) {
    l.evolutions ??= [];
    l.version = 3;
  }
  if (l.version < 4) {
    l.previsions ??= [];
    if (l.phase === 'saison' && l.jour < 30) publierPrevisions(l);
    l.version = 4;
  }
  if (l.version < 5) {
    l.transactions ??= [];
    l.retraites ??= [];
    for (const j of Object.values(l.joueurs)) j.contrat ??= contratInitial(j, l.saison);
    l.version = 5;
  }
  if (l.version < 6) {
    l.reglages ??= { loterie: 'nba2019' };
    l.version = 6;
  }
  if (l.version < 7) {
    initialiserChoix(l);
    l.version = 7;
  }
  if (l.version < 8) {
    l.niveauReference ??= niveauLigue(Object.values(l.joueurs));
    l.version = 8;
  }
  if (l.version < 9) {
    l.coach ??= coachParDefaut();
    l.version = 9;
  }
  if (l.version < 10) {
    l.staff ??= staffInitial(l);
    l.budgetStaff ??= 9_000_000;
    l.version = 10;
  }
  if (l.version < 11) {
    l.proprio ??= creerProprio(l, l.equipeJoueur);
    l.version = 11;
  }
  // Las Vegas : l'ancien nom par défaut (Jackpots) devient Scorpions, s'il n'avait pas été personnalisé.
  const lvg = l.equipes.find((e) => e.id === 'LVG');
  if (lvg && lvg.nom === 'Jackpots') {
    lvg.nom = 'Scorpions';
    lvg.symbole = '🦂';
    if (l.expansion?.options.vegas.nom === 'Jackpots') l.expansion.options.vegas = { ...l.expansion.options.vegas, nom: 'Scorpions', symbole: '🦂' };
  }
  if (Object.values(l.joueurs).some((j) => !j.numero)) attribuerNumeros(l);
  corrigerPostes(l);
  reequilibrerClassesEnCours(l);
  // Notes du coach jamais réglées (60 partout, l'ancienne valeur par défaut) : elles passent à 70.
  const a = l.coach?.attributs;
  if (a && Object.values(a).every((x) => x === 60)) for (const k of Object.keys(a) as (keyof typeof a)[]) a[k] = 70;
  corrigerSaisonActus(l);
  // Parties déjà commencées : réputation et popularité mises au maximum de l'échelle (100), une seule fois.
  if (l.coach && !l.coach.notorieteMax) {
    l.coach.reputation = Math.max(l.coach.reputation, 100);
    l.coach.popularite = Math.max(l.coach.popularite, 100);
    l.coach.notorieteMax = true;
  }
  // Correction : le joueur voulait 75 de réputation et de popularité, pas 100 (une seule fois).
  if (l.coach && !l.coach.notoriete75) {
    if (l.coach.reputation === 100) l.coach.reputation = 75;
    if (l.coach.popularite === 100) l.coach.popularite = 75;
    l.coach.notoriete75 = true;
  }
  // Habitudes de tir copiées sur un mauvais modèle (ex. un ailier à 76 à 3 pts qui n'en tentait jamais) : recalées sur les notes.
  if (!l.correctifs?.includes('part3')) {
    const recaler = (j: Joueur) => {
      const attendue = part3Attendue(j.attributs.tir3, j.poste);
      if (j.genere && j.tendances.part3 < attendue * 0.5) j.tendances = { ...j.tendances, part3: attendue };
      else j.tendances = recalerPart3(j.tendances, j.attributs.tir3, j.poste);
    };
    Object.values(l.joueurs).forEach(recaler);
    l.classeDraft?.prospects.forEach((p) => recaler(p.joueur));
    (l.correctifs ??= []).push('part3');
  }
  corrigerLadders(l);
  return l;
}

/** Postes corrigés dans les données : appliqués aussi aux parties déjà commencées (ancien poste → nouveau). */
const CORRECTIONS_POSTE: Record<string, { avant: Poste; apres: Poste }> = {
  'ousmane-dienge': { avant: 'C', apres: 'SF' },
};

function corrigerPostes(l: Ligue): void {
  for (const [id, c] of Object.entries(CORRECTIONS_POSTE)) {
    const j = l.joueurs[id];
    if (!j || j.poste !== c.avant) continue;
    j.poste = c.apres;
    if (!j.generalManuel) {
      j.general = generalCalcule(j);
      j.potentiel = Math.max(j.potentiel, j.general);
    }
  }
}

/** Crée une nouvelle partie à partir des données réelles (et des ajustements de notes du joueur). */
export interface OptionsPartie {
  format?: FormatSaison;
  expansion?: OptionsExpansion;
  formatPlayoffs?: FormatPlayoffs;
  /** play-in avant les playoffs (oui par défaut) */
  playin?: boolean;
  blessures?: boolean;
  /** compétitions internationales l'été (oui par défaut) */
  international?: boolean;
  /** date limite des échanges (part de la saison régulière) */
  deadline?: number;
  difficulte?: Difficulte;
  /** mode Commissaire : aucune équipe, tu diriges la ligue */
  mode?: 'gm' | 'commissaire';
}

export function nouvellePartie(
  equipeJoueur: string,
  graine = Date.now() % 2147483647,
  ajustements: Ajustements = {},
  coach: Coach = coachParDefaut(),
  options: OptionsPartie = {},
): Ligue {
  const rng = new Aleatoire(graine);
  if (options.mode === 'commissaire') equipeJoueur = '';
  const joueurs: Record<string, Joueur> = {};
  for (const j of chargerJoueurs()) {
    if (ajustements[j.id]) appliquerAjustement(j, ajustements[j.id]);
    joueurs[j.id] = j;
  }
  const equipes: Equipe[] = EQUIPES_SOURCE.map((e) => ({ ...e, couleurs: [...e.couleurs] as [string, string] }));
  // Expansion dès 2027 : les deux franchises sont là dès le premier calendrier.
  if (options.expansion?.annee === 2027) {
    equipes.push(...equipesExpansion(options.expansion.vegas));
    realigner(equipes, options.expansion.versEst);
  }
  const saison = 2027;
  const calendrier = genererCalendrier(equipes, rng, 0, options.format ?? 'nba').map((m) => ({ ...m, phase: 'saison' as const }));
  const maintenant = new Date().toISOString();
  const ligue: Ligue = {
    version: VERSION_SAUVEGARDE,
    id: `partie-${Date.now().toString(36)}-${rng.entier(0, 9999)}`,
    creeLe: maintenant,
    majLe: maintenant,
    saison,
    saisonInitiale: saison,
    equipeJoueur,
    ...(options.mode === 'commissaire' ? { mode: 'commissaire' as const } : {}),
    equipes,
    joueurs,
    jour: 0,
    dateDebut: DEBUT_SAISON[saison] ?? `${saison - 1}-10-20`,
    phase: 'saison',
    calendrier,
    resultats: {},
    stats: { saison: {}, playoffs: {} },
    playin: [],
    correctifs: ['part3'],
    series: [],
    seeds: {},
    dernierMatch: {},
    graine: rng.graine,
    palmares: [],
    recompenses: [],
    ladders: [],
    evolutions: [],
    previsions: [],
    transactions: [],
    retraites: [],
    reglages: {
      loterie: 'nba2019',
      format: options.format ?? 'nba',
      formatPlayoffs: options.formatPlayoffs ?? '5577',
      playin: options.playin ?? true,
      blessures: options.blessures ?? true,
      difficulte: options.difficulte ?? 'normal',
      ...(options.deadline ? { deadline: options.deadline } : {}),
    },
    choix: [],
    niveauReference: 0,
    coach,
    staff: [],
    budgetStaff: 9_000_000,
  };
  ligue.staff = staffInitial(ligue);
  ligue.niveauReference = niveauLigue(Object.values(ligue.joueurs));
  initialiserChoix(ligue);
  // Le marché des agents libres d'octobre : vétérans sans contrat et non draftés de 2026.
  agentsLibresDepart(ligue, new Aleatoire((hacher('agents-libres-depart') ^ ligue.graine) >>> 0));
  if (options.expansion) {
    ligue.expansion = { options: options.expansion, active: false, terminee: false, protections: {}, ordre: [], choix: [] };
    if (options.expansion.annee === 2027) activerExpansion(ligue);
  }
  if (options.international === false) for (const c of Object.keys(INFOS_COMPETITION) as Competition[]) basculerCompetition(ligue, c);
  ligue.proprio = creerProprio(ligue, equipeJoueur);
  if (options.mode === 'commissaire') ligue.siege = creerSiege(ligue);
  ligue.budgetStaff = budgetStaffPour(ligue, ligue.proprio);
  genererOffresSelection(ligue);
  // La saison ne part pas d'un coup : d'abord la préparation (expansion, camp, présaison), puis le coup d'envoi.
  ligue.preparation = { saison };
  attribuerNumeros(ligue);
  return ligue;
}

/** Mode Commissaire : tu diriges la ligue, aucune équipe. */
export const estCommissaire = (ligue: Pick<Ligue, 'mode'>) => ligue.mode === 'commissaire';

export function effectif(ligue: Ligue, equipeId: string): Joueur[] {
  return Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === equipeId)
    .sort((a, b) => b.general - a.general);
}

export function equipeParId(ligue: Ligue, id: string): Equipe {
  const e = ligue.equipes.find((x) => x.id === id);
  if (!e) throw new Error(`Équipe inconnue : ${id}`);
  return e;
}

function ajouterStats(table: Record<string, StatsCumul>, l: LigneStats) {
  if (l.sec <= 0) return;
  const s = (table[l.joueurId] ??= {
    joueurId: l.joueurId,
    equipeId: l.equipeId,
    mj: 0,
    tit: 0,
    sec: 0,
    pts: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    oreb: 0,
    dreb: 0,
    ast: 0,
    stl: 0,
    blk: 0,
    tov: 0,
    pf: 0,
    pm: 0,
  });
  s.equipeId = l.equipeId;
  s.mj++;
  if (l.titulaire) s.tit++;
  for (const k of ['sec', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm'] as const) {
    s[k] += l[k];
  }
  s.pc = (s.pc ?? 0) + (l.pc ?? 0);
}

const BLESSURES: { nom: string; min: number; max: number; poids: number }[] = [
  { nom: 'Contracture', min: 1, max: 4, poids: 30 },
  { nom: 'Entorse de la cheville', min: 3, max: 14, poids: 28 },
  { nom: 'Douleur au genou', min: 2, max: 12, poids: 14 },
  { nom: 'Lésion aux ischio-jambiers', min: 8, max: 25, poids: 10 },
  { nom: 'Mal de dos', min: 2, max: 10, poids: 8 },
  { nom: 'Fracture de la main', min: 25, max: 45, poids: 4 },
  { nom: 'Entorse du genou', min: 20, max: 50, poids: 4 },
  { nom: 'Rupture du ligament croisé', min: 240, max: 320, poids: 1 },
  { nom: "Rupture du tendon d'Achille", min: 250, max: 340, poids: 1 },
];

/** Après un match : forme, moral, blessures. */
function apresMatch(ligue: Ligue, r: ResultatMatch, rng: Aleatoire) {
  const gagnant = r.scoreDom > r.scoreExt ? r.domicile : r.exterieur;
  for (const l of r.box) {
    const j = ligue.joueurs[l.joueurId];
    if (!j) continue;
    const victoire = l.equipeId === gagnant;
    // Un coach motivateur garde son vestiaire concentré, même dans les mauvaises séries.
    const motivation = attributCoach(ligue, l.equipeId, 'motivation');
    const psy = directiveStaff(ligue, l.equipeId, 'psychologue');
    const repos =
      60 +
      (motivation - 60) / 3 +
      (noteStaff(ligue, l.equipeId, 'psychologue') - 60) / 6 +
      bonusCapitaine(ligue, l.equipeId) +
      (psy === 'serenite' ? 2 : psy === 'exigence' ? -2 : 0);
    j.moral = Math.max(
      20,
      Math.min(95, j.moral + (victoire ? 1.2 : -1.2 * (1 - (motivation - 60) / 100)) + (repos - j.moral) * (psy === 'serenite' ? 0.05 : 0.04)),
    );
    if (l.sec <= 0) {
      j.forme *= 0.9;
      continue;
    }
    const min = l.sec / 60;
    const attendu = ((j.reference.pts + j.reference.reb * 0.6 + j.reference.pas * 0.8) / Math.max(10, j.reference.min)) * min;
    const reel = l.pts + (l.oreb + l.dreb) * 0.6 + l.ast * 0.8 - l.tov * 0.8;
    const ecart = (reel - attendu) / Math.max(4, attendu);
    j.forme = Math.max(-10, Math.min(10, j.forme * 0.75 + ecart * (psy === 'exigence' ? 2.2 : 2) + rng.normale(0, 1.3)));
    // Préparateur physique : moins de blessures ; staff médical : retours plus rapides.
    const prepa = noteStaff(ligue, l.equipeId, 'preparateur');
    const medical = noteStaff(ligue, l.equipeId, 'medical');
    const charge = l.equipeId === ligue.equipeJoueur ? RISQUE_BLESSURE[intensiteActuelle(ligue)] : 1;
    const dPrepa = directiveStaff(ligue, l.equipeId, 'preparateur');
    const dMed = directiveStaff(ligue, l.equipeId, 'medical');
    const consignes = (dPrepa === 'prevention' ? 0.88 : dPrepa === 'performance' ? 1.08 : 1) * (dMed === 'prudent' ? 0.92 : dMed === 'rapide' ? 1.08 : 1);
    const pBlessure =
      0.011 * (l.sec / 2100) * (1 + Math.max(0, j.age - 31) * 0.08) * (1 - (prepa - 60) / 150) * charge * consignes * (ligue.siege?.facteurBlessures ?? 1);
    // Fréquence calibrée : un titulaire se blesse ~0,75 fois par saison, pour ~15 jours en moyenne (réglable : sans blessures).
    if (ligue.reglages?.blessures !== false && !j.blessure && rng.chance(pBlessure)) {
      const type = BLESSURES[rng.indexPondere(BLESSURES.map((b) => b.poids))];
      j.blessure = {
        nom: type.nom,
        joursRestants: Math.max(
          1,
          Math.round(rng.entier(type.min, type.max) * (1 - (medical - 60) / 150) * (dMed === 'prudent' ? 1.1 : dMed === 'rapide' ? 0.85 : 1)),
        ),
      };
      if (l.equipeId === ligue.equipeJoueur) {
        const n = j.blessure.joursRestants;
        notifier(ligue, {
          cat: 'blessure',
          titre: `${j.nom} blessé : ${j.blessure.nom.toLowerCase()}`,
          texte: `Le staff médical a examiné ${j.nom} après le match : ${j.blessure.nom.toLowerCase()}. Indisponibilité estimée : ${n} jour${n > 1 ? 's' : ''}${n >= 20 ? ', une longue absence : pense à revoir ta rotation' : n <= 3 ? ', rien de grave' : ''}.`,
          joueurId: j.id,
        });
      }
    }
  }
}

export function joueursDisponibles(ligue: Ligue, equipeId: string): Joueur[] {
  const tous = effectif(ligue, equipeId).filter((j) => !j.gLeague);
  const valides = tous.filter((j) => !j.blessure);
  if (valides.length >= 8) return valides;
  // Trop de blessés : les moins touchés jouent quand même.
  const blesses = tous.filter((j) => j.blessure).sort((a, b) => a.blessure!.joursRestants - b.blessure!.joursRestants);
  return [...valides, ...blesses.slice(0, 8 - valides.length)];
}

/** Tactique d'une équipe pour un match : la tienne si tu l'as réglée, sinon celle de l'IA (avec contre tactique). */
export function tactiqueMatch(ligue: Ligue, id: string, adversaires: Joueur[], matchId: string): Tactique {
  const mienne = ligue.tactiques?.[id];
  if (id === ligue.equipeJoueur && modeDuMatch(ligue, matchId) === 'delegue') {
    const base = mienne ?? tactiqueAuto(joueursDisponibles(ligue, id));
    const h = hacher(matchId + 'assistant');
    const a = ajustementAssistant(base, adversaires, noteAssistants(ligue), (h % 1000) / 1000, ((h >>> 10) % 1000) / 1000);
    entrainement(ligue).dernierAjustement = { matchId, texte: a.texte };
    return a.tactique;
  }
  if (mienne) return mienne;
  const base = tactiqueAuto(joueursDisponibles(ligue, id));
  return ajusterContre(base, adversaires, (hacher(matchId + id) % 1000) / 1000);
}

function contextesMatch(ligue: Ligue, m: MatchCalendrier) {
  const dispo = { [m.domicile]: joueursDisponibles(ligue, m.domicile), [m.exterieur]: joueursDisponibles(ligue, m.exterieur) };
  const contexte = (id: string) => ({
    equipeId: id,
    joueurs: dispo[id],
    backToBack: ligue.dernierMatch[id] === m.jour - 1,
    tactique: tactiqueMatch(ligue, id, dispo[id === m.domicile ? m.exterieur : m.domicile], m.id),
    // Je dirige : ton sens tactique ; je délègue : celui de tes assistants.
    bonusTirs:
      bonusTactique(id === ligue.equipeJoueur && modeDuMatch(ligue, m.id) === 'delegue' ? noteAssistants(ligue) : attributCoach(ligue, id, 'tactique')) +
      (noteStaff(ligue, id, 'assistantAttaque') - 60) * 0.0002 +
      bonusEntrainement(ligue, id).tirs,
    bonusDefense: (noteStaff(ligue, id, 'assistantDefense') - 60) * 0.0002 + bonusEntrainement(ligue, id).defense,
    fatigueStaff:
      (1 - (noteStaff(ligue, id, 'preparateur') - 60) / 400) *
      ({ prevention: 1.03, performance: 0.97 }[directiveStaff(ligue, id, 'preparateur') ?? ''] ?? 1) *
      (id === ligue.equipeJoueur ? FATIGUE_MATCH[intensiteActuelle(ligue)] : 1),
  });
  return [contexte(m.domicile), contexte(m.exterieur)] as const;
}

export interface MatchPresaison {
  /** identifiant (pour la feuille de match) ; absent dans les vieilles sauvegardes */
  id?: string;
  /** jour (avant le coup d'envoi : négatif) */
  jour?: number;
  adversaire: string;
  domicile: boolean;
  /** score, une fois le match joué */
  pour?: number;
  contre?: number;
  meilleur?: string;
  /** feuille de match complète */
  resultat?: ResultatMatch;
}

export interface Presaison {
  saison: number;
  matchs: MatchPresaison[];
}

export const presaisonJouee = (p: Presaison | undefined) => !!p && p.matchs.every((m) => m.pour !== undefined);

/** Présaison : 4 matchs amicaux de ton équipe programmés au calendrier avant la reprise (ne comptent pas). */
export function planifierPresaison(ligue: Ligue): Presaison {
  if (ligue.presaison?.saison === ligue.saison) return ligue.presaison;
  if (estCommissaire(ligue)) return (ligue.presaison = { saison: ligue.saison, matchs: [] });
  // Les effectifs doivent être faits : la draft d'expansion est d'abord bouclée.
  if (expansionEnAttente(ligue)) terminerExpansion(ligue);
  completerTwoWay(ligue);
  const moi = ligue.equipeJoueur;
  const rng = new Aleatoire((hacher('presaison' + ligue.saison) ^ ligue.graine) >>> 0);
  const complet = (id: string) => joueursDisponibles(ligue, id).length >= 8;
  const autres = ligue.equipes.filter((e) => e.id !== moi && complet(e.id)).map((e) => e.id);
  const matchs: MatchPresaison[] = [];
  for (let k = 0; k < 4 && autres.length; k++) {
    const adv = autres.splice(rng.entier(0, autres.length - 1), 1)[0];
    matchs.push({ id: `pre${ligue.saison}-${k}`, jour: -15 + k * 2, adversaire: adv, domicile: k % 2 === 0 });
  }
  return (ligue.presaison = { saison: ligue.saison, matchs });
}

/** Joue le prochain match de présaison (avec tes minutes et ta tactique du moment). Renvoie le match joué. */
export function jouerMatchPresaison(ligue: Ligue): MatchPresaison | null {
  const p = planifierPresaison(ligue);
  const x = p.matchs.find((m) => m.pour === undefined);
  if (!x) return null;
  const moi = ligue.equipeJoueur;
  const id = x.id ?? `pre${ligue.saison}-${p.matchs.indexOf(x)}`;
  const jour = x.jour ?? -8;
  const m: MatchCalendrier = { id, jour, domicile: x.domicile ? moi : x.adversaire, exterieur: x.domicile ? x.adversaire : moi, phase: 'saison' };
  const [d, e] = contextesMatch(ligue, m);
  const r = simulerMatch(d, e, new Aleatoire((hacher(id) ^ ligue.graine) >>> 0), { id, jour, phase: 'saison', etalon: etalonDe(ligue) });
  const mesLignes = r.box.filter((l) => l.equipeId === moi).sort((a, b) => b.pts - a.pts);
  x.pour = x.domicile ? r.scoreDom : r.scoreExt;
  x.contre = x.domicile ? r.scoreExt : r.scoreDom;
  x.meilleur = mesLignes[0] ? `${ligue.joueurs[mesLignes[0].joueurId]?.nom ?? ''} (${mesLignes[0].pts} pts)` : '';
  x.resultat = { ...r, actions: undefined };
  // Rodage : les automatismes se mettent en place.
  for (const j of effectif(ligue, moi)) j.forme = Math.max(j.forme ?? 0, Math.min(3, (j.forme ?? 0) + 0.15));
  // La présaison terminée, les effectifs sont faits : les médias publient leurs pronostics.
  if (presaisonJouee(p) && !ligue.previsions.some((v) => v.saison === ligue.saison)) publierPrevisions(ligue);
  return x;
}

/** Un match retrouvé : saison en cours, présaison, ou archives de tes matchs des saisons passées. */
export function trouverResultat(ligue: Ligue, id: string): { r: ResultatMatch; libelle?: string; date?: string } | null {
  if (ligue.resultats[id]) return { r: ligue.resultats[id] };
  const pre = ligue.presaison?.matchs.find((m) => m.resultat?.id === id);
  if (pre?.resultat) return { r: pre.resultat, libelle: 'Présaison' };
  const a = ligue.archiveMatchs?.find((x) => x.cle === id);
  if (a)
    return {
      r: a.r,
      libelle: `${a.r.id.startsWith('pre') ? 'Présaison' : a.r.phase === 'playoffs' ? 'Playoffs' : a.r.phase === 'playin' ? 'Play-in' : 'Saison régulière'} ${nomSaison(a.saison)}`,
      date: a.date,
    };
  return null;
}

/** Garde tes matchs (présaison comprise) avant de vider les résultats de la saison. */
function archiverMesMatchs(ligue: Ligue): void {
  const moi = ligue.equipeJoueur;
  const archive = (ligue.archiveMatchs ??= []);
  const liste = [
    ...(ligue.presaison?.saison === ligue.saison ? ligue.presaison.matchs.map((m) => m.resultat).filter((r): r is ResultatMatch => !!r) : []),
    ...Object.values(ligue.resultats).filter((r) => r.domicile === moi || r.exterieur === moi),
  ];
  for (const r of liste)
    archive.push({ cle: `arch-${ligue.saison}-${r.id}`, saison: ligue.saison, date: formaterDate(ligue, r.jour), r: { ...r, actions: undefined } });
  if (archive.length > 1200) archive.splice(0, archive.length - 1200);
}

/** Mon match du jour, s'il y en a un (pour le direct). */
export function monMatchDuJour(ligue: Ligue): MatchCalendrier | null {
  const moi = ligue.equipeJoueur;
  return matchsDuJour(ligue).find((m) => !ligue.resultats[m.id] && (m.domicile === moi || m.exterieur === moi)) ?? null;
}

/**
 * Match en direct : simulé à part (sa propre graine) avec les décisions prises en direct. Rejouer avec une décision
 * de plus ne change rien à ce qui s'est passé avant elle. Rien n'est enregistré : à la fin, `simulerJour(ligue,
 * undefined, resultat)` inscrit ce résultat.
 */
export function simulerMatchDirect(ligue: Ligue, interventions: Intervention[] = []): ResultatMatch | null {
  const m = monMatchDuJour(ligue);
  if (!m) return null;
  const [d, e] = contextesMatch(ligue, m);
  const rng = new Aleatoire((hacher('direct-' + m.id) ^ ligue.graine) >>> 0);
  return simulerMatch(d, e, rng, {
    id: m.id,
    jour: m.jour,
    phase: m.phase,
    intensitePlayoffs: m.phase === 'playoffs',
    journal: true,
    interventions,
    etalon: etalonDe(ligue),
  });
}

/**
 * Niveau de la ligue pour juger les tirs, plus le thermostat des points : après 60 matchs, si la moyenne de la saison
 * s'écarte de la cible, la réussite s'ajuste un peu. Calculé uniquement à partir de l'état de la partie (pas de cache),
 * pour qu'une partie rechargée continue exactement comme l'originale.
 */
function etalonDe(ligue: Ligue): EtalonLigue {
  let n = 0;
  let pts = 0;
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    n++;
    pts += r.scoreDom + r.scoreExt;
  }
  const base = etalonLigue(Object.values(ligue.joueurs).filter((j) => j.equipeId !== AGENT_LIBRE));
  return { ...base, ajustement: ajustementPoints(n >= 60 ? pts / (n * 2) : null) };
}

function jouerMatch(ligue: Ligue, m: MatchCalendrier, rng: Aleatoire, journal = false, impose?: ResultatMatch): ResultatMatch {
  const [cd, ce] = contextesMatch(ligue, m);
  const r =
    impose && impose.id === m.id
      ? impose
      : simulerMatch(cd, ce, rng, {
          id: m.id,
          jour: m.jour,
          phase: m.phase,
          intensitePlayoffs: m.phase === 'playoffs',
          neutre: !!m.lieu,
          journal,
          etalon: etalonDe(ligue),
        });
  // Le déroulé action par action n'est jamais sauvegardé (trop lourd) : il sert seulement au direct.
  const { actions, ...sansActions } = r;
  if (m.lieu) sansActions.lieu = m.lieu;
  else if (m.phase === 'saison' || m.phase === 'playin' || m.phase === 'playoffs') {
    sansActions.affluence = enregistrerAffluence(ligue, m.id, m.domicile, m.exterieur, m.phase, r.scoreDom > r.scoreExt);
  }
  ligue.resultats[m.id] = sansActions;
  ligue.dernierMatch[m.domicile] = m.jour;
  ligue.dernierMatch[m.exterieur] = m.jour;
  const table = m.phase === 'playoffs' ? ligue.stats.playoffs : m.phase === 'saison' ? ligue.stats.saison : null;
  if (table) for (const l of r.box) ajouterStats(table, l);
  enregistrerRecords(ligue, sansActions);
  apresMatch(ligue, sansActions, rng);
  return actions ? { ...sansActions, actions } : sansActions;
}

export function matchsDuJour(ligue: Ligue, jour = ligue.jour): MatchCalendrier[] {
  return ligue.calendrier.filter((m) => m.jour === jour);
}

/**
 * Simule une journée complète. Renvoie les résultats du jour.
 * `direct` : id d'une équipe dont on veut le match action par action (champ `actions` du résultat).
 */
export function simulerJour(ligue: Ligue, direct?: string, impose?: ResultatMatch): ResultatMatch[] {
  if (ligue.phase === 'terminee' || ligue.phase === 'intersaison') return [];
  if (enPreparation(ligue)) coupEnvoi(ligue);
  if (expansionEnAttente(ligue)) terminerExpansion(ligue);
  expirerConferences(ligue);
  appliquerCauserie(ligue);
  const jourJoue = ligue.jour;
  const blessesAvant = new Set(
    Object.values(ligue.joueurs)
      .filter((j) => j.blessure)
      .map((j) => j.id),
  );
  const transactionsAvant = ligue.transactions.length;
  // All-Star Weekend à la mi-février.
  let allStarJoue = false;
  // (Il a pu être lancé depuis la page All-Star, épreuve par épreuve : les news sortent quand même ce jour-là.)
  const dejaAllStar = !!ligue.allStar?.some((a) => a.saison === ligue.saison);
  if (ligue.phase === 'saison' && ligue.jour >= jourAllStar(ligue) && (!dejaAllStar || ligue.jour === jourAllStar(ligue))) {
    if (!dejaAllStar) jouerAllStar(ligue);
    allStarJoue = true;
  }
  journeeMaillots(ligue);
  attribuerNumeros(ligue);
  const rng = new Aleatoire(ligue.graine);
  const resultats: ResultatMatch[] = [];
  for (const m of matchsDuJour(ligue)) {
    if (ligue.resultats[m.id]) continue;
    const r = jouerMatch(ligue, m, rng, !!direct && (m.domicile === direct || m.exterieur === direct), impose);
    resultats.push(r);
    if (m.phase === 'playin') resoudrePlayIn(ligue, m, r);
    if (m.phase === 'playoffs') resoudreSerie(ligue, m, r);
  }
  // Jour sans match pour ton équipe : séance d'entraînement.
  const moi = ligue.equipeJoueur;
  const joue = (jour: number) => ligue.calendrier.some((m) => m.jour === jour && (m.domicile === moi || m.exterieur === moi));
  // Jours sans match : vacances si la saison est finie pour nous, sinon jour off de temps en temps, sinon séance.
  if (ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs') {
    if (saisonFinie(ligue, moi)) journeeVacances(effectif(ligue, moi));
    else if (!joue(ligue.jour)) {
      if (jourDeRepos(joue, ligue.jour)) {
        // Tes All-Stars partent au week-end All-Star (la veille et le jour du match) : pas de repos pour eux ces deux jours-là.
        const j = jourAllStar(ligue);
        const prep = ligue.allStarPrep?.saison === ligue.saison ? ligue.allStarPrep : undefined;
        const allStars = new Set(
          ligue.jour === j || ligue.jour === j - 1
            ? (['Est', 'Ouest'] as const).flatMap((c) => [...(prep?.titulaires?.[c]?.ids ?? []), ...(prep?.remplacants?.[c] ?? [])])
            : [],
        );
        reposDuJour(
          ligue,
          effectif(ligue, moi).filter((x) => !allStars.has(x.id)),
        );
      } else if (ligue.phase !== 'playin') seanceDuJour(ligue, effectif(ligue, moi), joue(ligue.jour - 1), joue(ligue.jour + 1));
    }
  }
  if (joue(ligue.jour)) humeurApresMatch(ligue);
  if (ligue.phase === 'saison' || ligue.phase === 'playin' || ligue.phase === 'playoffs') {
    const r = resultats.find((x) => x.domicile === moi || x.exterieur === moi);
    journeeViePerso(ligue, r ? r.scoreDom > r.scoreExt === (r.domicile === moi) : null);
  }
  if (ligue.phase === 'saison' || ligue.phase === 'playoffs') journeeVestiaire(ligue);
  journeeGLeague(ligue);
  journeeSalles(ligue);
  if (majBigBoard(ligue) && ligue.classeDraft) actusProspects(ligue, ligue.classeDraft);
  // Récupération des blessés.
  for (const j of Object.values(ligue.joueurs)) {
    if (j.blessure && --j.blessure.joursRestants <= 0) {
      if (j.equipeId === ligue.equipeJoueur && j.blessure.nom !== 'Repos')
        notifier(ligue, {
          cat: 'blessure',
          titre: `${j.nom} est rétabli`,
          texte: `Le staff médical a donné son feu vert : ${j.nom} est de nouveau disponible.`,
          joueurId: j.id,
        });
      j.blessure = null;
    }
  }
  if (ligue.phase === 'saison' && (ligue.jour === 75 || ligue.jour === 150)) rappelContrats(ligue);
  journeeAllStar(ligue);
  ligue.graine = rng.graine;
  const phaseAvant = ligue.phase;
  avancerPhase(ligue);
  ligue.jour++;
  if (phaseAvant === 'saison') tradesIA(ligue, rngTrades(ligue));
  signaturesIAEnSaison(ligue);
  if (phaseAvant === 'saison') publierRecompenses(ligue, ligue.phase !== 'saison');
  genererActualites(ligue, { jour: jourJoue, resultats, blessesAvant, transactionsAvant, allStarJoue });
  if (phaseAvant === 'playoffs' && (ligue.phase as Phase) === 'terminee') actusFinDeSaison(ligue);
  if (estCommissaire(ligue)) journeeSiege(ligue, resultats);
  else apresJourneePresse(ligue, resultats, transactionsAvant, jourJoue);
  ligue.majLe = new Date().toISOString();
  return resultats;
}

function toutJoue(ligue: Ligue, phase: PhaseMatch) {
  return ligue.calendrier.filter((m) => m.phase === phase).every((m) => ligue.resultats[m.id]);
}

let compteurId = 0;
function nouvelId(ligue: Ligue, prefixe: string) {
  compteurId++;
  return `${prefixe}${ligue.saison}-${ligue.calendrier.length + 1}-${compteurId}`;
}

function planifier(ligue: Ligue, m: Omit<MatchCalendrier, 'id'>, prefixe: string): MatchCalendrier {
  const match = { ...m, id: nouvelId(ligue, prefixe) };
  ligue.calendrier.push(match);
  return match;
}

function avancerPhase(ligue: Ligue) {
  if (ligue.phase === 'saison' && toutJoue(ligue, 'saison')) {
    // Sans play-in (règle votée par les propriétaires), les 8 premiers vont directement en playoffs.
    if (ligue.reglages?.playin === false) lancerPlayoffs(ligue, ligue.jour + 3);
    else lancerPlayIn(ligue, ligue.jour + 2);
    annoncerPreconvocations(ligue);
  } else if (ligue.phase === 'playin' && toutJoue(ligue, 'playin') && ligue.playin.every((p) => p.vainqueur)) {
    const decisifsFinis = ligue.playin.filter((p) => p.type === 'decisif').length === 2;
    if (decisifsFinis) lancerPlayoffs(ligue, ligue.jour + 3);
  } else if (ligue.phase === 'playoffs') {
    planifierPlayoffs(ligue);
  }
}

// ---------- Play-in ----------

function lancerPlayIn(ligue: Ligue, jour: number) {
  ligue.phase = 'playin';
  for (const conf of ['Est', 'Ouest'] as Conference[]) {
    const cl = classementConference(ligue.equipes, Object.values(ligue.resultats), conf);
    cl.forEach((l) => (ligue.seeds[l.equipeId] = l.rang));
    const s = (rang: number) => cl[rang - 1].equipeId;
    for (const [type, dom, ext] of [
      ['7-8', 7, 8],
      ['9-10', 9, 10],
    ] as const) {
      const m = planifier(ligue, { jour, domicile: s(dom), exterieur: s(ext), phase: 'playin' }, 'P');
      ligue.playin.push({ id: m.id, conference: conf, type, domicile: m.domicile, exterieur: m.exterieur });
    }
  }
}

function resoudrePlayIn(ligue: Ligue, m: MatchCalendrier, r: ResultatMatch) {
  const p = ligue.playin.find((x) => x.id === m.id);
  if (!p) return;
  p.vainqueur = r.scoreDom > r.scoreExt ? r.domicile : r.exterieur;
  const conf = ligue.playin.filter((x) => x.conference === p.conference);
  const m78 = conf.find((x) => x.type === '7-8');
  const m910 = conf.find((x) => x.type === '9-10');
  if (m78?.vainqueur && m910?.vainqueur && !conf.some((x) => x.type === 'decisif')) {
    const perdant78 = m78.vainqueur === m78.domicile ? m78.exterieur : m78.domicile;
    const d = planifier(ligue, { jour: m.jour + 2, domicile: perdant78, exterieur: m910.vainqueur, phase: 'playin' }, 'P');
    ligue.playin.push({ id: d.id, conference: p.conference, type: 'decisif', domicile: d.domicile, exterieur: d.exterieur });
  }
}

// ---------- Playoffs ----------

function lancerPlayoffs(ligue: Ligue, jour: number) {
  ligue.phase = 'playoffs';
  for (const conf of ['Est', 'Ouest'] as Conference[]) {
    const cl = classementConference(ligue.equipes, Object.values(ligue.resultats), conf);
    const top6 = cl.slice(0, 6).map((l) => l.equipeId);
    const pi = ligue.playin.filter((p) => p.conference === conf);
    const tete = pi.length
      ? [...top6, pi.find((p) => p.type === '7-8')!.vainqueur!, pi.find((p) => p.type === 'decisif')!.vainqueur!]
      : cl.slice(0, 8).map((l) => l.equipeId);
    tete.forEach((id, i) => (ligue.seeds[id] = i + 1));
    for (const [a, b] of [
      [1, 8],
      [4, 5],
      [3, 6],
      [2, 7],
    ]) {
      ligue.series.push({
        id: `${conf}-T1-${a}${b}`,
        tour: 1,
        conference: conf,
        haut: tete[a - 1],
        bas: tete[b - 1],
        seedHaut: a,
        seedBas: b,
        vHaut: 0,
        vBas: 0,
        aGagner: victoiresSerie(ligue, 1),
        matchs: [],
      });
    }
  }
  for (const s of ligue.series) planifierMatchSerie(ligue, s, jour);
}

/** Format 2-2-1-1-1 : matchs 1, 2, 5 et 7 chez l'équipe qui a l'avantage du terrain. */
function planifierMatchSerie(ligue: Ligue, s: Serie, jour: number) {
  const n = s.matchs.length + 1;
  const chezHaut = (aGagner(s) === 3 ? [1, 2, 5] : [1, 2, 5, 7]).includes(n);
  const m = planifier(ligue, { jour, domicile: chezHaut ? s.haut : s.bas, exterieur: chezHaut ? s.bas : s.haut, phase: 'playoffs', serieId: s.id }, 'O');
  s.matchs.push(m.id);
}

function resoudreSerie(ligue: Ligue, m: MatchCalendrier, r: ResultatMatch) {
  const s = ligue.series.find((x) => x.id === m.serieId);
  if (!s) return;
  const vainqueur = r.scoreDom > r.scoreExt ? r.domicile : r.exterieur;
  if (vainqueur === s.haut) s.vHaut++;
  else s.vBas++;
  if (s.vHaut === aGagner(s)) s.vainqueur = s.haut;
  if (s.vBas === aGagner(s)) s.vainqueur = s.bas;
  if (s.vainqueur && s.tour >= 3 && !s.mvp) {
    s.mvp = mvpSerie(ligue, s);
    if (s.tour === 3 && s.mvp) annoncerMvpConference(ligue, s);
  }
}

/** MVP des finales de conférence : news (et notification si c'est un de tes joueurs). */
function annoncerMvpConference(ligue: Ligue, s: Serie) {
  const j = ligue.joueurs[s.mvp!];
  if (!j) return;
  const trophee = s.conference === 'Est' ? 'trophée Larry Byrd' : 'trophée Majik Johnsen';
  const ligne = ligneSerie(ligue, s, j.id);
  const eq = ligue.equipes.find((e) => e.id === s.vainqueur);
  publier(
    ligue,
    {
      type: 'evenement',
      titre: `${j.nom} élu MVP des finales de conférence ${s.conference === 'Est' ? 'Est' : 'Ouest'}`,
      texte: `${j.nom} reçoit le ${trophee} après la qualification des ${eq?.nom ?? s.vainqueur} pour les Finales ${LIGUE}${ligne ? ` (${ligne})` : ''}.`,
      equipes: [s.vainqueur!],
      joueurs: [j.id],
      importance: 3,
    },
    { notifier: false },
  );
  if (s.vainqueur === ligue.equipeJoueur)
    notifier(ligue, {
      cat: 'recompense',
      titre: `${j.nom} élu MVP des finales de conférence !`,
      texte: `${j.nom} reçoit le ${trophee}${ligne ? ` : ${ligne}` : ''}.`,
      joueurId: j.id,
      page: 'playoffs',
    });
}

/** Moyennes d'un joueur sur une série (« 28,5 pts, 9,0 rbd, 6,3 pd en 6 matchs »). */
export function ligneSerie(ligue: Ligue, s: Serie, id: string): string {
  let n = 0;
  const t = { pts: 0, reb: 0, ast: 0 };
  for (const mid of s.matchs) {
    const l = ligue.resultats[mid]?.box.find((x) => x.joueurId === id && x.sec > 0);
    if (!l) continue;
    n++;
    t.pts += l.pts;
    t.reb += l.oreb + l.dreb;
    t.ast += l.ast;
  }
  const f = (x: number) => (x / Math.max(1, n)).toFixed(1).replace('.', ',');
  return n ? `${f(t.pts)} pts, ${f(t.reb)} rbd, ${f(t.ast)} pd en ${n} match${n > 1 ? 's' : ''}` : '';
}

function bilan(ligue: Ligue, id: string) {
  const l = classementLigue(ligue.equipes, Object.values(ligue.resultats)).find((x) => x.equipeId === id)!;
  return { pct: l.pct, rang: l.rang };
}

function planifierPlayoffs(ligue: Ligue) {
  const prochainJour = ligue.jour + 2;
  const tourActuel = Math.max(...ligue.series.map((s) => s.tour)) as Serie['tour'];
  const actives = ligue.series.filter((s) => s.tour === tourActuel);
  // Séries en cours : prochain match si aucun n'est en attente.
  for (const s of actives) {
    if (s.vainqueur) continue;
    const enAttente = s.matchs.some((id) => !ligue.resultats[id]);
    if (!enAttente) planifierMatchSerie(ligue, s, prochainJour);
  }
  if (!actives.every((s) => s.vainqueur)) return;
  if (tourActuel === 4) {
    const finale = actives[0];
    ligue.champion = finale.vainqueur;
    ligue.phase = 'terminee';
    const meilleur = classementLigue(ligue.equipes, Object.values(ligue.resultats))[0];
    ligue.palmares.push({
      saison: ligue.saison,
      champion: finale.vainqueur!,
      finaliste: finale.vainqueur === finale.haut ? finale.bas : finale.haut,
      meilleurBilan: meilleur.equipeId,
      mvpFinales: finale.mvp ?? mvpSerie(ligue, finale),
      mvpConference: Object.fromEntries(
        ligue.series.filter((x) => x.tour === 3 && x.mvp && x.conference !== 'Finale').map((x) => [x.conference, x.mvp!]),
      ) as Partial<Record<Conference, string>>,
    });
    // Awards de la saison (dévoilés à la cérémonie, tes joueurs reçoivent leur message à la fin), puis archives.
    ligue.awards = [...(ligue.awards ?? []), ...calculerAwards(ligue)];
    archiverSaison(ligue);
    bilanCoach(ligue);
    finDeSaisonCoachs(ligue, (id) => bilanEquipe(ligue, id));
    finDeSaisonGMs(ligue, (id) => bilanEquipe(ligue, id));
    genererOffresSelection(ligue);
    preparerTournois(ligue);
    return;
  }
  // Tour suivant.
  const tour = (tourActuel + 1) as Serie['tour'];
  const nouvelles: Serie[] = [];
  const creer = (a: Serie, b: Serie, conference: Serie['conference']) => {
    const x = a.vainqueur!;
    const y = b.vainqueur!;
    let haut = x;
    let bas = y;
    if (conference === 'Finale') {
      const bx = bilan(ligue, x);
      const by = bilan(ligue, y);
      if (by.rang < bx.rang) [haut, bas] = [y, x];
    } else if (ligue.seeds[y] < ligue.seeds[x]) [haut, bas] = [y, x];
    nouvelles.push({
      id: `${conference}-T${tour}-${haut}-${bas}`,
      tour,
      conference,
      haut,
      bas,
      seedHaut: ligue.seeds[haut],
      seedBas: ligue.seeds[bas],
      vHaut: 0,
      vBas: 0,
      aGagner: victoiresSerie(ligue, tour),
      matchs: [],
    });
  };
  if (tour === 4) {
    const est = actives.find((s) => s.conference === 'Est')!;
    const ouest = actives.find((s) => s.conference === 'Ouest')!;
    creer(est, ouest, 'Finale');
  } else {
    for (const conf of ['Est', 'Ouest'] as Conference[]) {
      const c = actives.filter((s) => s.conference === conf); // ordre du tableau conservé
      for (let i = 0; i < c.length; i += 2) creer(c[i], c[i + 1], conf);
    }
  }
  ligue.series.push(...nouvelles);
  for (const s of nouvelles) planifierMatchSerie(ligue, s, prochainJour + 1);
}

// ---------- Commandes de simulation ----------

export function simulerJours(ligue: Ligue, n: number): number {
  let joues = 0;
  for (let i = 0; i < n && ligue.phase !== 'terminee'; i++) {
    simulerJour(ligue);
    joues++;
  }
  return joues;
}

/** Nombre de matchs de saison régulière joués par l'équipe qui en a joué le plus. */
/** Fin de la draft d'expansion (l'IA choisit pour qui n'a pas fini) : effectifs complétés en two-way. */
export function terminerExpansion(ligue: Ligue): void {
  avancerExpansion(ligue, true);
  completerTwoWay(ligue);
  if (ligue.phase === 'saison' && !enPreparation(ligue)) publierPrevisions(ligue);
}

/** Nombre de matchs de saison régulière par équipe (selon le format de la saison). */
export function matchsSaison(ligue: Pick<Ligue, 'calendrier' | 'equipes'>): number {
  const n = ligue.calendrier.filter((m) => m.phase === 'saison').length;
  return n ? Math.round((n * 2) / ligue.equipes.length) : 82;
}

/** Dernier jour de la saison régulière. */
export function dernierJourSaison(ligue: Pick<Ligue, 'calendrier'>): number {
  return Math.max(0, ...ligue.calendrier.filter((m) => m.phase === 'saison').map((m) => m.jour));
}

export function matchsJouesMax(ligue: Ligue): number {
  const n: Record<string, number> = {};
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    n[r.domicile] = (n[r.domicile] ?? 0) + 1;
    n[r.exterieur] = (n[r.exterieur] ?? 0) + 1;
  }
  return Math.max(0, ...Object.values(n));
}

export function finSaisonReguliere(ligue: Ligue): boolean {
  return ligue.phase !== 'saison';
}

/** Prochain jour où l'équipe joue (ou null). */
export function prochainMatch(ligue: Ligue, equipeId: string): MatchCalendrier | null {
  return (
    ligue.calendrier.filter((m) => !ligue.resultats[m.id] && (m.domicile === equipeId || m.exterieur === equipeId)).sort((a, b) => a.jour - b.jour)[0] ?? null
  );
}

/** Passe à la saison suivante : mêmes effectifs, un an de plus, stats remises à zéro. */
/**
 * Ouvre l'intersaison (après la draft) : progressions, retraites, fins de contrat, puis la free agency
 * où tu négocies toi-même. La saison suivante démarre avec `lancerSaison`.
 */
export function ouvrirIntersaison(ligue: Ligue): void {
  if (ligue.phase !== 'terminee') throw new Error("La saison en cours n'est pas terminée.");
  if (ligue.emploi?.licencie) throw new Error('Tu as été renvoyé : choisis d’abord ton nouveau club.');
  // Draft : si tu ne l'as pas faite toi-même, elle se joue automatiquement (ton choix compris).
  if (!draftEnCours(ligue)?.termine) draftAutomatique(ligue);
  // La compétition internationale de l'été se joue avant (si tu ne l'as pas suivie).
  for (const t of preparerTournois(ligue)) if (!t.joue) disputerTournoi(ligue, t);
  const rng = new Aleatoire(ligue.graine);
  const ancienne = ligue.saison;
  const nouveau = (j: Joueur) => j.classe === ancienne; // la classe de draft qui vient d'arriver
  // Chaque joueur progresse ou décline selon son âge, son temps de jeu, son travail et sa saison.
  const tous = Object.values(ligue.joueurs).filter((j) => !nouveau(j));
  const biais = biaisPerformance(tous, ligue.stats.saison);
  // Le sens du développement de ton coach pèse sur la progression de tes joueurs.
  const bonusDev = (j: Joueur) => {
    if (affilieA(ligue, j) === ligue.equipeJoueur) return bonusGLeague(ligue, j);
    if (j.equipeId !== ligue.equipeJoueur) return 0;
    let b = (attributCoach(ligue, j.equipeId, 'developpement') - 60) / 20;
    if (j.age <= 25) b += (noteStaff(ligue, j.equipeId, 'developpement') - 60) / 30;
    const dDev = directiveStaff(ligue, j.equipeId, 'developpement');
    if (dDev === 'jeunes') b += j.age <= 23 ? 0.5 : -0.2;
    // Les jeunes qui jouent peu travaillent avec le staff G-League.
    const s = ligue.stats.saison[j.id];
    const mpm = s && s.mj ? s.sec / 60 / s.mj : 0;
    if (j.gLeague) b += bonusGLeague(ligue, j);
    else if (j.age <= 23 && mpm < 15)
      b += (noteStaff(ligue, j.equipeId, 'coachGLeague') - 60 + (noteStaff(ligue, j.equipeId, 'assistantGLeague') - 60) * 0.5) / 25;
    return b + bonusCharge(ligue, j);
  };
  // Équilibre de la ligue glissé dans l'évolution de chacun (plus de retrait de points après coup).
  // Le haut de la ligue suit son niveau de départ, les joueurs de rotation suivent la profondeur de départ.
  const corrHaut = correctionNiveau(niveauLigue(Object.values(ligue.joueurs)) - ligue.niveauReference);
  const corrProf = correctionProfondeur(niveauProfondeur(Object.values(ligue.joueurs)));
  const entrees = tous.map((j) => faireEvoluer(j, ligue.stats.saison[j.id], rng, biais, bonusDev(j), correctionJoueur(j.general, corrHaut, corrProf)));
  // Sécurité seulement en cas d'emballement (plus de 2 points de dérive), sans toucher ceux qui ont progressé.
  equilibrerNotes(tous, ligue.niveauReference, rng, entrees, DERIVE_MAX);
  progresCibles(ligue, tous, rng);
  for (const j of tous) {
    delete j.gLeague; // tout le monde rentre pour le training camp
    if (j.frustration) j.frustration = Math.round(j.frustration * 0.4); // l'été apaise les tensions
  }
  ligue.evolutions.push({ saison: ligue.saison, entrees });
  if (ligue.evolutions.length > 3) ligue.evolutions.shift();
  // Retraites (avant de changer de saison), puis contrats : décompte, prolongations, agents libres.
  const retraitesAvant = ligue.retraites.length;
  const joueursAvant = { ...ligue.joueurs };
  retraites(ligue, rng, nouveau);
  reconversions(ligue, ligue.retraites.slice(retraitesAvant), joueursAvant);
  maillotsApresRetraites(ligue, ligue.retraites.slice(retraitesAvant), joueursAvant);
  const transactionsAvant = ligue.transactions.length;
  departsEtranger(ligue, rng, nouveau);
  annoncerRetraitesEte(
    ligue,
    ligue.retraites.slice(retraitesAvant),
    ligue.transactions.slice(transactionsAvant).filter((t) => t.type === 'depart'),
  );
  ligue.saison++;
  renouvelerChoix(ligue);
  avancerStaff(ligue);
  intronisations(ligue);
  intersaisonCoachs(ligue);
  intersaisonSalles(ligue);
  intersaisonReconversions(ligue);
  nouveauBudget(ligue);
  avancerContrats(ligue, nouveau);
  for (const j of Object.values(ligue.joueurs)) {
    if (nouveau(j)) continue; // les rookies arrivent avec leur âge de première saison
    j.age++;
    if (j.rookie) delete j.rookie;
    j.experience = (j.experience ?? 0) + 1;
    j.blessure = null;
    j.forme = 0;
    j.moral = 60;
  }
  optionsDeContrat(ligue);
  finsDeContrat(ligue, rng);
  // Ceux qui jouaient à l'étranger : progression d'une saison là-bas, et retour en NBA pour certains.
  retoursEtranger(ligue, rng, (j) => {
    faireEvoluer(j, undefined, rng, 0, 1);
  });
  ajusterEffectifs(ligue, ligue.equipeJoueur);
  // Expansion en 2028 : les deux franchises arrivent maintenant, draft d'expansion avant la free agency.
  if (ligue.expansion && !ligue.expansion.active && ligue.saison >= ligue.expansion.options.annee) {
    activerExpansion(ligue);
    terminerExpansion(ligue);
    prendreEquipeExpansion(ligue);
  }
  for (let k = 0; k < 3; k++) tradesIA(ligue, rng, 0.5);
  ligue.graine = rng.graine;
  ouvrirFreeAgency(ligue);
  ligue.phase = 'intersaison';
  preparerReunionAnnuelle(ligue);
  if (estCommissaire(ligue)) eteSiege(ligue);
  eteViePerso(ligue);
  appliquerEffetsInternationaux(ligue);
  ouvrirVentes(ligue);
  attribuerNumeros(ligue);
}

/** Termine la free agency et lance la saison régulière. */
export function lancerSaison(ligue: Ligue, options: { couperAuto?: boolean } = { couperAuto: true }): void {
  if (ligue.phase !== 'intersaison') throw new Error("Ce n'est pas l'intersaison.");
  terminerFreeAgency(ligue);
  // La réunion des propriétaires se tient avant la saison (ton assistant vote si tu n'y es pas allé).
  tenirReunionAnnuelle(ligue);
  const rng = new Aleatoire(ligue.graine);
  // Ton effectif n'est validé qu'au coup d'envoi : jusque-là, tu peux dépasser 16 contrats.
  ajusterEffectifs(ligue, options.couperAuto ? undefined : ligue.equipeJoueur);
  marcheAgentsLibres(ligue, rng);
  completerTwoWay(ligue);
  respecterPlancher(ligue);
  conclureVentes(ligue);
  debutSaisonProprio(ligue);
  if (ligue.entrainement) ligue.entrainement.matchs = {};
  if (ligue.emploi && !ligue.emploi.licencie) ligue.emploi = undefined;
  for (const j of Object.values(ligue.joueurs)) if (j.equipeId !== AGENT_LIBRE) delete j.droitsBird;
  if (ligue.transactions.length > 3000) {
    const coupe = ligue.transactions.length - 3000;
    ligue.transactions.splice(0, coupe);
    if (ligue.transactionsPubliees !== undefined) ligue.transactionsPubliees = Math.max(0, ligue.transactionsPubliees - coupe);
  }
  // Mode Commissaire : le directeur du calendrier reprend les priorités que tu lui as données la saison passée.
  const prefs = ligue.siege?.calendrierSaison;
  ligue.calendrier = genererCalendrier(ligue.equipes, rng, 0, ligue.reglages?.format ?? 'nba', prefs ? reglagesCalendrier(prefs) : {}).map((m) => ({
    ...m,
    phase: 'saison' as const,
  }));
  archiverMesMatchs(ligue);
  ligue.resultats = {};
  ligue.stats = { saison: {}, playoffs: {} };
  ligue.playin = [];
  ligue.series = [];
  ligue.seeds = {};
  ligue.champion = undefined;
  ligue.dernierMatch = {};
  ligue.jour = 0;
  ligue.phase = 'saison';
  ligue.dateDebut = `${ligue.saison - 1}-10-20`;
  ligue.graine = rng.graine;
  debutSaisonSalles(ligue);
  attribuerNumeros(ligue);
  for (const { equipeId, joueur } of revoirFranchisePlayers(ligue)) {
    const e = ligue.equipes.find((x) => x.id === equipeId)!;
    publier(ligue, {
      type: 'transaction',
      titre: `${e.ville} ${e.nom} : ${joueur.nom} devient le franchise player`,
      texte: joueur.age <= 23 ? `À ${joueur.age} ans, le club construit son avenir autour de lui.` : `Le club bâtit son projet autour de sa star.`,
      equipes: [equipeId],
      joueurs: [joueur.id],
      importance: 1,
    });
  }
  annoncesDebutSaison(ligue);
  expirerConferences(ligue);
  ligue.preparation = { saison: ligue.saison };
}

/** Le soir du coup d'envoi, ton équipe ne joue pas : ton premier match est décalé à un jour libre. */
function eviterMatchJourJ(ligue: Ligue): void {
  const moi = ligue.equipeJoueur;
  const m = ligue.calendrier.find((x) => x.jour === ligue.jour && x.phase === 'saison' && (x.domicile === moi || x.exterieur === moi));
  if (!m) return;
  const occupe = (id: string, j: number) => ligue.calendrier.some((x) => x !== m && x.jour === j && (x.domicile === id || x.exterieur === id));
  for (let j = ligue.jour + 1; j < ligue.jour + 10; j++)
    if (![m.domicile, m.exterieur].some((id) => occupe(id, j) || (occupe(id, j - 1) && occupe(id, j + 1)))) {
      m.jour = j;
      ligue.calendrier.sort((a, b) => a.jour - b.jour);
      return;
    }
}

// ---------- Préparation de la saison (avant le coup d'envoi) ----------

export interface Preparation {
  saison: number;
  campPasse?: boolean;
  reunionPassee?: boolean;
  /** rendez-vous avec le proprio fait (objectif fixé d'après l'effectif) */
  proprioVu?: boolean;
}

export type IdEtape = 'expansion' | 'proprio' | 'camp' | 'presaison' | 'reunion' | 'effectif' | 'coupEnvoi';

export interface EtapePreparation {
  id: IdEtape;
  titre: string;
  texte: string;
  faite: boolean;
  /** date indicative (jours avant le coup d'envoi, négatif) */
  jour: number;
  /** on peut la sauter */
  facultative: boolean;
}

export function enPreparation(ligue: Ligue): boolean {
  return ligue.phase === 'saison' && ligue.preparation?.saison === ligue.saison;
}

/** Les étapes avant le coup d'envoi, dans l'ordre. */
export function etapesPreparation(ligue: Ligue): EtapePreparation[] {
  if (!enPreparation(ligue)) return [];
  const p = ligue.preparation!;
  const ex = ligue.expansion;
  const etapes: EtapePreparation[] = [];
  if (ex?.active && (!ex.terminee || ex.options.annee === ligue.saison))
    etapes.push({
      id: 'expansion',
      titre: 'Draft d’expansion',
      texte: 'Las Vegas et Seattle piochent 14 joueurs chacune dans les effectifs (8 protégés par club).',
      faite: ex.terminee,
      jour: -30,
      facultative: false,
    });
  // Mode Commissaire : pas d'équipe à préparer, la saison commence avec ton discours d'Opening Night.
  if (estCommissaire(ligue)) {
    etapes.push({
      id: 'coupEnvoi',
      titre: 'Opening Night',
      texte: 'Ton discours d’ouverture, puis la saison régulière commence. Ton chef de cabinet a préparé l’agenda de la saison.',
      faite: false,
      jour: 0,
      facultative: false,
    });
    return etapes;
  }
  const trop = excedentEffectif(ligue);
  etapes.push(
    {
      id: 'proprio',
      titre: 'Rendez-vous avec le proprio',
      texte: 'Il fixe l’objectif de la saison d’après ton effectif ; tu peux discuter de la vision du club.',
      faite: !!p.proprioVu,
      jour: -24,
      facultative: false,
    },
    {
      id: 'camp',
      titre: 'Training camp',
      texte: 'À domicile ou en tournée à l’étranger, avec jusqu’à 3 agents libres à l’essai.',
      faite: !!p.campPasse || (ligue.camps ?? []).some((c) => c.saison === ligue.saison),
      jour: -21,
      facultative: true,
    },
    {
      id: 'presaison',
      titre: 'Matchs de présaison',
      texte: '4 matchs amicaux pour roder l’équipe (ils ne comptent pas au classement). Ensuite, les médias publient leurs pronostics.',
      faite: ligue.presaison?.saison === ligue.saison && presaisonJouee(ligue.presaison),
      jour: -15,
      facultative: false,
    },
    {
      id: 'reunion',
      titre: 'Réunion d’équipe',
      texte: 'Fixe l’objectif devant le groupe, les règles de vie, et choisis ton capitaine.',
      faite: !!p.reunionPassee || etatGroupe(ligue).reunion === ligue.saison,
      jour: -2,
      facultative: true,
    },
    {
      id: 'effectif',
      titre: 'Effectif à valider',
      texte: trop
        ? `Tu as ${trop} joueur(s) de trop : ${EFFECTIF_MAX} contrats au maximum au coup d’envoi (les two-way ne comptent pas).`
        : `${EFFECTIF_MAX} contrats au maximum au coup d’envoi : ton effectif est en règle.`,
      faite: !trop,
      jour: -1,
      facultative: false,
    },
    {
      id: 'coupEnvoi',
      titre: 'Coup d’envoi',
      texte: 'La conférence de presse de rentrée, puis la saison régulière commence.',
      faite: false,
      jour: 0,
      facultative: false,
    },
  );
  return etapes;
}

export function prochaineEtape(ligue: Ligue): EtapePreparation | null {
  return etapesPreparation(ligue).find((e) => !e.faite) ?? null;
}

/** Sauter une étape facultative (camp ou réunion). */
export function passerEtape(ligue: Ligue, id: 'camp' | 'reunion'): void {
  if (!ligue.preparation) return;
  if (id === 'camp') ligue.preparation.campPasse = true;
  else ligue.preparation.reunionPassee = true;
}

/** Rendez-vous avec le proprio : l'objectif est fixé d'après l'effectif tel qu'il est maintenant. */
export function rencontrerProprio(ligue: Ligue): void {
  if (expansionEnAttente(ligue)) terminerExpansion(ligue);
  debutSaisonProprio(ligue);
  if (ligue.preparation) ligue.preparation.proprioVu = true;
}

/** Matchs de présaison : après la draft d'expansion (les effectifs doivent être complets). */
export function jouerMatchsPresaison(ligue: Ligue): Presaison {
  if (expansionEnAttente(ligue)) terminerExpansion(ligue);
  completerTwoWay(ligue);
  const p = planifierPresaison(ligue);
  while (jouerMatchPresaison(ligue));
  if (!ligue.previsions.some((v) => v.saison === ligue.saison)) publierPrevisions(ligue);
  return p;
}

/** Coup d'envoi : ce qui reste se fait automatiquement, puis pronostics, news et conférence de presse. */
export function coupEnvoi(ligue: Ligue): void {
  if (!enPreparation(ligue)) return;
  // Validation des effectifs : chaque club revient à 16 contrats (le tien aussi si tu ne l'as pas fait).
  ajusterEffectifs(ligue);
  if (!ligue.preparation?.proprioVu) rencontrerProprio(ligue);
  jouerMatchsPresaison(ligue);
  prolongationAutomatique(ligue);
  eviterMatchJourJ(ligue);
  ligue.preparation = undefined;
  attribuerNumeros(ligue);
  if (!ligue.previsions.some((p) => p.saison === ligue.saison)) publierPrevisions(ligue);
  actusDebutSaison(ligue);
  if (estCommissaire(ligue)) debutSaisonSiege(ligue);
  else conferenceDebutSaison(ligue);
}

/** Enchaîne tout l'été d'un coup (draft, intersaison, free agency automatique) jusqu'à la nouvelle saison. */
export function nouvelleSaison(ligue: Ligue): void {
  // Enchaînement automatique : renvoyé, tu prends la première offre.
  if (ligue.emploi?.licencie) accepterOffre(ligue, ligue.emploi.offres[0].equipeId);
  if (ligue.phase === 'terminee') ouvrirIntersaison(ligue);
  lancerSaison(ligue);
}

/**
 * MVP d'une série (Finales NBA, finales de conférence) : le meilleur joueur du vainqueur sur la série,
 * avec la même échelle que les autres votes (un point 1,2, une passe 1).
 */
function mvpSerie(ligue: Ligue, finale: Serie): string | undefined {
  const cumul: Record<string, { n: number; s: number }> = {};
  for (const id of finale.matchs) {
    const r = ligue.resultats[id];
    if (!r) continue;
    for (const l of r.box) {
      if (l.equipeId !== finale.vainqueur || l.sec <= 0) continue;
      const c = (cumul[l.joueurId] ??= { n: 0, s: 0 });
      c.n++;
      c.s += 1.2 * l.pts + 0.9 * (l.oreb + l.dreb) + l.ast + 1.8 * l.stl + 1.5 * l.blk - 1.4 * l.tov;
    }
  }
  return Object.entries(cumul).sort((a, b) => b[1].s - a[1].s)[0]?.[0];
}

/** Fin de saison : résultat de ton équipe et évolution de la réputation du coach. */
/** Bilan de saison régulière d'une équipe, son parcours et les victoires attendues par les médias. */
export function bilanEquipe(ligue: Ligue, id: string): { v: number; d: number; attendu: number; resultat: string } {
  let v = 0;
  let d = 0;
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison' || (r.domicile !== id && r.exterieur !== id)) continue;
    const gagne = r.scoreDom > r.scoreExt === (r.domicile === id);
    if (gagne) v++;
    else d++;
  }
  const prev = ligue.previsions.find((p) => p.saison === ligue.saison);
  const conf = ligue.equipes.find((e) => e.id === id)!.conference;
  const attendu = prev?.classements[conf].find((c) => c.equipeId === id)?.victoires ?? matchsSaison(ligue) / 2;
  return { v, d, attendu, resultat: resultatEquipe(ligue, id) };
}

function bilanCoach(ligue: Ligue): void {
  if (estCommissaire(ligue)) return;
  const { v, d, attendu, resultat } = bilanEquipe(ligue, ligue.equipeJoueur);
  evoluerCoach(ligue, resultat, v, attendu);
  bilanSaisonCoach(ligue, resultat, v, d, attendu);
  evaluerSaison(ligue, resultat, v);
  rappelEcheance(ligue);
  paieFinDeSaison(ligue, resultat);
}

/** Parcours d'une équipe sur la saison (« Champion », « 2e tour des playoffs », « Pas de playoffs »…). */
export function resultatEquipe(ligue: Ligue, moi: string): string {
  const series = ligue.series.filter((s) => s.haut === moi || s.bas === moi);
  const tourMax = Math.max(0, ...series.map((s) => s.tour));
  return ligue.champion === moi
    ? 'Champion'
    : tourMax === 4
      ? 'Finale'
      : tourMax === 3
        ? 'Finale de conférence'
        : tourMax === 2
          ? '2e tour des playoffs'
          : tourMax === 1
            ? '1er tour des playoffs'
            : ligue.playin.some((p) => p.domicile === moi || p.exterieur === moi)
              ? 'Éliminé au play-in'
              : 'Pas de playoffs';
}
