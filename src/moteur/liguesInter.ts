import { LIGUE } from './marque';
// Ligues internationales (mode Commissaire) : NBA Europe et NBA Africa League. Tu lances le projet, tu fixes les
// conditions (droit d'entrée, part des revenus pour la NBA, places permanentes), tu rencontres les propriétaires des
// clubs un par un (chacun répond selon ses moyens, son ambition et sa fidélité à sa ligue actuelle), tu invites ceux
// qui sont partants, puis tu lances la ligue. Ensuite elle vit : une journée par semaine, playoffs, Final Four,
// palmarès, revenus pour la NBA, rayonnement mondial, et des dossiers (concurrence, clubs en difficulté, candidats).
// La NBA Africa League suit un autre modèle : ce n'est pas une affaire d'argent pour la NBA mais un projet de
// développement. La NBA investit dans chaque club (académie, salle, diffusion), les clubs gagnent en visibilité et en
// revenus, et les académies révèlent des talents que les recruteurs NBA viennent observer.

import { publier } from './actualites';
import { notifier } from './notifications';
import { ORIGINES_INTER, ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import { budgetRestant, instant, ouvrirDossier, siegeDe, type Siege } from './siege';

export type IdLigueInter = 'europe' | 'afrique';
export type PersoClub = 'ambitieux' | 'prudent' | 'traditionnel' | 'businessman';

export const LIBELLE_PERSO_CLUB: Record<PersoClub, string> = {
  ambitieux: 'Ambitieux',
  prudent: 'Prudent',
  traditionnel: 'Attaché à la tradition',
  businessman: 'Homme d’affaires',
};

export interface ClubInter {
  id: string;
  nom: string;
  ville: string;
  pays: string;
  /** niveau sportif (50-80) */
  niveau: number;
  popularite: number;
  /** moyens financiers (0-100) */
  moyens: number;
  /** attachement à sa ligue actuelle (EuroLeague, BAL…) */
  fidelite: number;
  personnalite: PersoClub;
  /** nouvelle franchise portée par des investisseurs */
  nouveau?: boolean;
  proprio: string;
  statut: 'inconnu' | 'partant' | 'hesitant' | 'refus' | 'membre' | 'parti';
  avis?: string;
  /** dernière rencontre (instant) */
  rencontre?: number;
  permanent?: boolean;
  /** revenus annuels du club (M$), suivis pour la NBA Africa League */
  revenusClub?: number;
}

export interface ConditionsInter {
  /** droit d'entrée par club (M$) */
  droitEntree: number;
  /** part des revenus de la ligue reversée à la NBA (%) */
  partage: number;
  /** nombre de places permanentes (les autres se jouent chaque saison) */
  permanentes: number;
  /** ligue de développement : investissement de la NBA par club et par an (M$) */
  investissement?: number;
}

/** Bilan des académies (NBA Africa League). */
export interface AcademieInter {
  /** jeunes formés au total */
  formes: number;
  /** prospects repérés par les recruteurs NBA au total */
  reperes: number;
  saisons: { saison: number; formes: number; reperes: number; revenusClubs: number; revelation?: string }[];
}

export interface MatchInter {
  dom: string;
  ext: string;
  sd: number;
  se: number;
}

export interface SerieInter {
  a: string;
  b: string;
  va: number;
  vb: number;
}

export interface SaisonInter {
  saison: number;
  calendrier: [string, string][][];
  journee: number;
  resultats: MatchInter[][];
  phase: 'reguliere' | 'playoffs' | 'finalFour' | 'terminee';
  quarts?: SerieInter[];
  finalFour?: { demies: MatchInter[]; finale?: MatchInter };
  champion?: string;
  finaliste?: string;
}

export interface LigneClassementInter {
  id: string;
  v: number;
  d: number;
  pour: number;
  contre: number;
}

export interface LigueInter {
  id: IdLigueInter;
  etape: 'projet' | 'consultations' | 'active';
  conditions: ConditionsInter;
  clubs: ClubInter[];
  saisonDebut?: number;
  courante?: SaisonInter;
  palmares: { saison: number; champion: string; finaliste: string; revenus: number; audience: number }[];
  /** revenus annuels pour la NBA (déjà inclus dans les revenus de la ligue) */
  revenus: number;
  rencontres: { semaine: number; n: number };
  journal: { quand: number; texte: string }[];
  academie?: AcademieInter;
}

export interface ConfigLigueInter {
  nom: string;
  icone: string;
  min: number;
  max: number;
  droits: number[];
  partages: number[];
  permanentes: number[];
  /** revenus annuels moyens d'un club pour la ligue (M$) */
  revenuParClub: number;
  concurrente: string;
  cout: number;
  score: number;
  continent: string;
  /** 'developpement' : la NBA investit au lieu de toucher une part des revenus */
  modele?: 'developpement';
  investissements?: number[];
}

export const CONFIG_INTER: Record<IdLigueInter, ConfigLigueInter> = {
  europe: {
    nom: `${LIGUE} Europe`,
    icone: '🇪🇺',
    min: 12,
    max: 16,
    droits: [300, 500, 900],
    partages: [15, 25, 40],
    permanentes: [8, 12, 16],
    revenuParClub: 25,
    concurrente: 'la ligue européenne actuelle',
    cout: 2,
    score: 80,
    continent: 'européens',
  },
  afrique: {
    nom: `${LIGUE} Africa League`,
    icone: '🌍',
    min: 10,
    max: 16,
    droits: [0, 2, 5],
    partages: [0, 0, 0],
    permanentes: [6, 10, 16],
    revenuParClub: 4,
    concurrente: 'la fédération internationale et la ligue africaine',
    cout: 1,
    score: 74,
    continent: 'africains',
    modele: 'developpement',
    investissements: [1, 3, 6],
  },
};

type Modele = Omit<ClubInter, 'statut' | 'proprio'>;
const c = (
  id: string,
  nom: string,
  ville: string,
  pays: string,
  niveau: number,
  popularite: number,
  moyens: number,
  fidelite: number,
  personnalite: PersoClub,
  nouveau?: boolean,
): Modele => ({ id, nom, ville, pays, niveau, popularite, moyens, fidelite, personnalite, nouveau });

const CLUBS: Record<IdLigueInter, Modele[]> = {
  europe: [
    c('rma', 'Madrid Royal', 'Madrid', 'Espagne', 74, 92, 95, 72, 'traditionnel'),
    c('fcb', 'Barcelone BC', 'Barcelone', 'Espagne', 72, 88, 78, 68, 'traditionnel'),
    c('fen', 'Istanbul Kadıköy', 'Istanbul', 'Turquie', 74, 80, 85, 50, 'ambitieux'),
    c('efs', 'Istanbul Anatolia', 'Istanbul', 'Turquie', 71, 70, 75, 58, 'businessman'),
    c('oly', 'Le Pirée BC', 'Le Pirée', 'Grèce', 73, 78, 70, 62, 'traditionnel'),
    c('pao', 'Athènes BC', 'Athènes', 'Grèce', 74, 80, 80, 45, 'ambitieux'),
    c('par', 'Belgrade Partisans', 'Belgrade', 'Serbie', 70, 75, 45, 58, 'traditionnel'),
    c('zve', 'Belgrade Étoile', 'Belgrade', 'Serbie', 70, 72, 45, 60, 'traditionnel'),
    c('mon', 'Monaco Basket', 'Monaco', 'Monaco', 71, 55, 72, 38, 'businessman'),
    c('pba', 'Paris BC', 'Paris', 'France', 69, 62, 68, 22, 'ambitieux'),
    c('asv', 'Lyon-Villeurbanne', 'Lyon', 'France', 66, 58, 55, 30, 'ambitieux'),
    c('zal', 'Kaunas BC', 'Kaunas', 'Lituanie', 68, 74, 40, 70, 'traditionnel'),
    c('bay', 'Munich BC', 'Munich', 'Allemagne', 69, 72, 85, 42, 'businessman'),
    c('alb', 'ALBA Berlin', 'Berlin', 'Allemagne', 64, 62, 45, 40, 'prudent'),
    c('oli', 'Olimpia Milan', 'Milan', 'Italie', 70, 70, 78, 48, 'businessman'),
    c('vir', 'Bologne Basket', 'Bologne', 'Italie', 68, 60, 60, 55, 'prudent'),
    c('mta', 'Tel-Aviv BC', 'Tel-Aviv', 'Israël', 68, 70, 55, 55, 'traditionnel'),
    c('val', 'Valence Basket', 'Valence', 'Espagne', 66, 55, 55, 50, 'prudent'),
    c('bas', 'Baskonia', 'Vitoria', 'Espagne', 66, 58, 48, 64, 'traditionnel'),
    c('dub', 'Dubaï BC', 'Dubaï', 'Émirats arabes unis', 66, 45, 92, 18, 'ambitieux'),
    c('lon', 'Londres (nouvelle franchise)', 'Londres', 'Royaume-Uni', 63, 52, 88, 0, 'businessman', true),
    c('man', 'Manchester (nouvelle franchise)', 'Manchester', 'Royaume-Uni', 61, 42, 72, 0, 'businessman', true),
    c('rom', 'Rome (nouvelle franchise)', 'Rome', 'Italie', 61, 48, 66, 0, 'ambitieux', true),
  ],
  afrique: [
    c('pet', 'Luanda BC', 'Luanda', 'Angola', 62, 70, 58, 52, 'traditionnel'),
    c('ahl', 'Le Caire BC', 'Le Caire', 'Égypte', 62, 82, 72, 50, 'traditionnel'),
    c('itt', 'Al Ittihad', 'Alexandrie', 'Égypte', 59, 62, 55, 48, 'traditionnel'),
    c('usm', 'Monastir BC', 'Monastir', 'Tunisie', 60, 55, 48, 46, 'prudent'),
    c('dou', 'AS Douanes', 'Dakar', 'Sénégal', 58, 60, 38, 38, 'ambitieux'),
    c('riv', 'Port Harcourt BC', 'Port Harcourt', 'Nigeria', 58, 55, 42, 32, 'ambitieux'),
    c('fus', 'Rabat BC', 'Rabat', 'Maroc', 59, 60, 58, 44, 'prudent'),
    c('apr', 'Kigali BC', 'Kigali', 'Rwanda', 58, 58, 48, 38, 'ambitieux'),
    c('reg', 'REG', 'Kigali', 'Rwanda', 57, 50, 45, 40, 'prudent'),
    c('stm', 'Stade Malien', 'Bamako', 'Mali', 56, 52, 32, 44, 'traditionnel'),
    c('ctt', 'Cape Town Tigers', 'Le Cap', 'Afrique du Sud', 57, 50, 52, 28, 'businessman'),
    c('abc', 'ABC Fighters', 'Abidjan', 'Côte d’Ivoire', 56, 52, 38, 38, 'ambitieux'),
    c('lag', 'Lagos (nouvelle franchise)', 'Lagos', 'Nigeria', 56, 58, 62, 0, 'businessman', true),
    c('nai', 'Nairobi (nouvelle franchise)', 'Nairobi', 'Kenya', 54, 46, 50, 0, 'ambitieux', true),
    c('lom', 'Lomé (nouvelle franchise)', 'Lomé', 'Togo', 53, 46, 42, 0, 'ambitieux', true),
    c('kin', 'Kinshasa (nouvelle franchise)', 'Kinshasa', 'RD Congo', 54, 55, 44, 0, 'ambitieux', true),
    c('acc', 'Accra (nouvelle franchise)', 'Accra', 'Ghana', 54, 50, 50, 0, 'businessman', true),
    c('joh', 'Johannesburg (nouvelle franchise)', 'Johannesburg', 'Afrique du Sud', 55, 48, 66, 0, 'businessman', true),
  ],
};

const rngInter = (ligue: Ligue, sel: string) => new Aleatoire((hacher(`inter-${sel}`) ^ ligue.graine) >>> 0);

export function ligueInter(ligue: Ligue, id: IdLigueInter): LigueInter {
  const siege = siegeDe(ligue);
  const ligues = (siege.ligues ??= {});
  if (!ligues[id]) {
    const rng = rngInter(ligue, `creation-${id}`);
    const cfg = CONFIG_INTER[id];
    ligues[id] = {
      id,
      etape: 'projet',
      conditions: {
        droitEntree: cfg.droits[1],
        partage: cfg.partages[1],
        permanentes: cfg.permanentes[1],
        ...(cfg.investissements ? { investissement: cfg.investissements[1] } : {}),
      },
      clubs: CLUBS[id].map((m) => {
        const o =
          id === 'afrique'
            ? (ORIGINES_INTER.find((x) => x.pays.includes('SN')) ?? ORIGINES_INTER[0])
            : rng.chance(0.4)
              ? ORIGINES_INTER[rng.entier(0, ORIGINES_INTER.length - 1)]
              : ORIGINES_US;
        const proprio = m.nouveau
          ? `un groupe mené par ${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`
          : `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
        return { ...m, proprio, statut: 'inconnu' as const };
      }),
      palmares: [],
      revenus: 0,
      rencontres: { semaine: -1, n: 0 },
      journal: [],
    };
  }
  const li = ligues[id]!;
  // Anciennes parties : la ligue africaine devient une ligue de développement.
  if (CONFIG_INTER[id].modele === 'developpement' && li.conditions.investissement === undefined) {
    const cfg = CONFIG_INTER[id];
    li.conditions = { ...li.conditions, droitEntree: Math.min(li.conditions.droitEntree, cfg.droits[2]), partage: 0, investissement: cfg.investissements![1] };
  }
  if (CONFIG_INTER[id].modele === 'developpement') li.academie ??= { formes: 0, reperes: 0, saisons: [] };
  return li;
}

export const estDeveloppement = (li: LigueInter) => CONFIG_INTER[li.id].modele === 'developpement';

const membres = (li: LigueInter) => li.clubs.filter((x) => x.statut === 'membre');
export const nomClub = (li: LigueInter, id: string) => li.clubs.find((x) => x.id === id)?.nom.replace(' (nouvelle franchise)', '') ?? id;

function noter(ligue: Ligue, li: LigueInter, texte: string) {
  li.journal.push({ quand: instant(ligue), texte });
  if (li.journal.length > 60) li.journal.shift();
}

// ---------------------------------------------------------------------------------------------------------
// Le projet et les consultations
// ---------------------------------------------------------------------------------------------------------

export function lancerProjet(ligue: Ligue, id: IdLigueInter): string | null {
  const siege = siegeDe(ligue);
  const li = ligueInter(ligue, id);
  const cfg = CONFIG_INTER[id];
  if (li.etape !== 'projet') return 'Le projet est déjà lancé.';
  if (budgetRestant(siege) < cfg.cout) return `Il faut ${cfg.cout} M$ de budget pour l’étude et les déplacements.`;
  siege.depenses += cfg.cout;
  demarrer(ligue, li);
  return null;
}

function demarrer(ligue: Ligue, li: LigueInter) {
  const siege = siegeDe(ligue);
  const id = li.id;
  const cfg = CONFIG_INTER[id];
  li.etape = 'consultations';
  siege.projets[id] = 'Consultations en cours';
  siege.indicateurs.mondial = Math.min(100, siege.indicateurs.mondial + 1.5);
  noter(ligue, li, `Projet ${cfg.nom} lancé : place aux rencontres avec les propriétaires des clubs ${cfg.continent}.`);
  publier(ligue, {
    type: 'evenement',
    equipes: [],
    joueurs: [],
    titre: `${cfg.icone} La ${LIGUE} lance officiellement le projet ${cfg.nom}`,
    texte: `Le commissaire va rencontrer les propriétaires des grands clubs ${cfg.continent}. ${cfg.concurrente[0].toUpperCase()}${cfg.concurrente.slice(1)} observe la manœuvre avec inquiétude.`,
    importance: 3,
  });
}

/** Changer les conditions : les clubs hésitants ou réticents pourront être revus. */
export function changerConditions(ligue: Ligue, id: IdLigueInter, cond: Partial<ConditionsInter>): string | null {
  const li = ligueInter(ligue, id);
  if (li.etape === 'active') return 'La ligue est lancée : les conditions sont fixées.';
  li.conditions = { ...li.conditions, ...cond };
  for (const x of li.clubs) if (x.statut === 'hesitant' || x.statut === 'refus' || x.statut === 'partant') x.rencontre = undefined;
  return null;
}

export const RENCONTRES_PAR_SEMAINE = 3;

export function rencontresRestantes(ligue: Ligue, id: IdLigueInter): number {
  const li = ligueInter(ligue, id);
  const semaine = Math.floor(instant(ligue) / 7);
  return li.rencontres.semaine === semaine ? Math.max(0, RENCONTRES_PAR_SEMAINE - li.rencontres.n) : RENCONTRES_PAR_SEMAINE;
}

/** Ce que pense un propriétaire des conditions (score > 55 : partant, 40-55 : hésitant). */
export function scoreClub(ligue: Ligue, li: LigueInter, club: ClubInter, bruit = 0): { score: number; raison: string } {
  const siege = siegeDe(ligue);
  const cfg = CONFIG_INTER[li.id];
  const cond = li.conditions;
  const dev = cfg.modele === 'developpement';
  const charge = dev ? 1 + cond.droitEntree / Math.max(0.3, club.moyens / 62) / 40 : cond.droitEntree / (cfg.droits[1] * Math.max(0.3, club.moyens / 62));
  const persos: Record<PersoClub, number> = { ambitieux: 10, businessman: 4, prudent: -3, traditionnel: -5 };
  const permanent = club.popularite >= 70 && !club.nouveau ? (cond.permanentes >= cfg.permanentes[1] ? 5 : -9) : cond.permanentes >= cfg.permanentes[2] ? 3 : 0;
  const parts = {
    charge: -(charge - 1) * 24,
    fidelite: -club.fidelite * 0.28,
    partage: dev
      ? ((cond.investissement ?? 3) - 3) * (club.moyens < 50 ? 5 : 3)
      : -(cond.partage - cfg.partages[1]) * 0.55 * (club.personnalite === 'businessman' ? 1.5 : 1),
    permanent,
  };
  const score =
    cfg.score -
    20 +
    (siege.indicateurs.mondial - 60) * 0.4 +
    persos[club.personnalite] +
    parts.charge +
    parts.fidelite +
    parts.partage +
    parts.permanent +
    Math.min(12, membres(li).length * 1.1) +
    (club.nouveau ? 6 : 0) +
    bruit;
  const pire = (Object.entries(parts) as [keyof typeof parts, number][]).sort((a, b) => a[1] - b[1])[0];
  const raisons: Record<keyof typeof parts, string> = {
    charge: `Le droit d’entrée (${cond.droitEntree} M$) est au-dessus de nos moyens.`,
    fidelite: `Nous sommes très attachés à ${cfg.concurrente}. Partir serait une trahison pour nos supporters.`,
    partage: dev
      ? `Avec ${cond.investissement ?? 0} M$ par an, nous ne pouvons pas bâtir une vraie académie.`
      : `La ${LIGUE} garderait ${cond.partage} % des revenus : c’est trop.`,
    permanent:
      cond.permanentes < cfg.permanentes[1] ? 'Sans place permanente garantie, nous ne prendrons pas le risque.' : 'Nous voulons des garanties sportives.',
  };
  return { score, raison: pire[1] < -4 ? raisons[pire[0]] : 'Les conditions nous conviennent.' };
}

const PHRASES_PARTANT = [
  'Nous sommes prêts. Dites-nous où signer.',
  'C’est l’avenir du basket ici, nous voulons en être.',
  'Comptez sur nous dès la première saison.',
];
const PHRASES_HESITANT = ['Laissez-nous réfléchir.', 'Nous voulons d’abord voir qui d’autre vous rejoint.', 'Ce n’est pas non, mais ce n’est pas encore oui.'];
const PHRASES_REFUS = ['Ce sera sans nous.', 'Nous ne pouvons pas accepter en l’état.', 'Revenez avec une autre offre.'];

/** Rencontre avec le propriétaire d'un club. */
export function rencontrer(ligue: Ligue, id: IdLigueInter, clubId: string): string | null {
  const li = ligueInter(ligue, id);
  const club = li.clubs.find((x) => x.id === clubId);
  if (!club) return 'Club inconnu.';
  if (li.etape === 'projet') return 'Lance d’abord le projet.';
  if (club.statut === 'membre') return 'Ce club fait déjà partie de la ligue.';
  if (rencontresRestantes(ligue, id) <= 0) return `Ton agenda est plein : ${RENCONTRES_PAR_SEMAINE} rendez-vous par semaine au maximum.`;
  const now = instant(ligue);
  if (club.rencontre !== undefined && now - club.rencontre < 14) return 'Tu l’as vu il y a moins de deux semaines : change les conditions ou attends un peu.';
  const semaine = Math.floor(now / 7);
  if (li.rencontres.semaine !== semaine) li.rencontres = { semaine, n: 0 };
  li.rencontres.n++;
  const rng = rngInter(ligue, `rencontre-${clubId}-${now}`);
  const { score, raison } = scoreClub(ligue, li, club, rng.normale(0, 5));
  club.rencontre = now;
  const phrase = (l: string[]) => l[rng.entier(0, l.length - 1)];
  if (score >= 55) {
    club.statut = 'partant';
    club.avis = `« ${phrase(PHRASES_PARTANT)}${raison === 'Les conditions nous conviennent.' ? '' : ' Nous avons quelques réserves, mais nous en serons.'} »`;
  } else if (score >= 40) {
    club.statut = 'hesitant';
    club.avis = `« ${raison} ${phrase(PHRASES_HESITANT)} »`;
  } else {
    club.statut = 'refus';
    club.avis = `« ${raison} ${phrase(PHRASES_REFUS)} »`;
  }
  noter(
    ligue,
    li,
    `Rencontre avec ${club.proprio} (${nomClub(li, club.id)}) : ${club.statut === 'partant' ? 'partant' : club.statut === 'hesitant' ? 'hésitant' : 'refus'}.`,
  );
  return null;
}

/** Inviter officiellement un club. */
export function inviter(ligue: Ligue, id: IdLigueInter, clubId: string): string | null {
  const li = ligueInter(ligue, id);
  const cfg = CONFIG_INTER[id];
  const club = li.clubs.find((x) => x.id === clubId);
  if (!club) return 'Club inconnu.';
  if (club.statut === 'membre') return 'Déjà membre.';
  if (club.statut !== 'partant' && club.statut !== 'hesitant') return 'Rencontre d’abord son propriétaire.';
  if (membres(li).length >= cfg.max) return `La ligue est complète (${cfg.max} clubs).`;
  const rng = rngInter(ligue, `invitation-${clubId}-${instant(ligue)}`);
  if (club.statut === 'hesitant') {
    const { score } = scoreClub(ligue, li, club);
    if (!rng.chance(Math.max(0.1, (score - 35) / 25))) {
      club.statut = 'refus';
      club.avis = '« Merci pour l’invitation, mais nous déclinons pour l’instant. »';
      noter(ligue, li, `${nomClub(li, club.id)} décline l’invitation.`);
      return `${nomClub(li, club.id)} décline l’invitation.`;
    }
  }
  club.statut = 'membre';
  club.permanent = membres(li).length <= li.conditions.permanentes;
  noter(ligue, li, `${nomClub(li, club.id)} accepte l’invitation (${club.permanent ? 'place permanente' : 'place à défendre'}).`);
  if (li.etape === 'active')
    publier(ligue, {
      type: 'evenement',
      equipes: [],
      joueurs: [],
      titre: `${cfg.icone} ${nomClub(li, club.id)} rejoint la ${cfg.nom}`,
      texte: `Le club jouera dès la saison prochaine.`,
      importance: 1,
    });
  return null;
}

/** Lancer la ligue : elle commence à la prochaine saison NBA (ou tout de suite si on est avant le coup d'envoi). */
export function lancerLigue(ligue: Ligue, id: IdLigueInter): string | null {
  const siege = siegeDe(ligue);
  const li = ligueInter(ligue, id);
  const cfg = CONFIG_INTER[id];
  const m = membres(li);
  if (li.etape !== 'consultations') return 'Rien à lancer.';
  if (m.length < cfg.min) return `Il faut au moins ${cfg.min} clubs (tu en as ${m.length}).`;
  li.etape = 'active';
  const avantSaison = ligue.phase === 'intersaison' || ligue.phase === 'terminee' || !!ligue.preparation;
  li.saisonDebut = ligue.phase === 'terminee' ? ligue.saison + 1 : avantSaison ? ligue.saison : ligue.saison + 1;
  const droits = m.length * li.conditions.droitEntree;
  const dev = estDeveloppement(li);
  if (dev) {
    // Projet de développement : pas de recette pour la NBA, mais un vrai rayonnement.
    const invest = li.conditions.investissement ?? 3;
    siege.indicateurs.proprios = Math.max(0, siege.indicateurs.proprios - Math.min(3, (m.length * invest) / 30));
    siege.indicateurs.image = Math.min(100, siege.indicateurs.image + 2 + invest / 3);
    siege.indicateurs.joueurs = Math.min(100, siege.indicateurs.joueurs + 1.5);
    siege.indicateurs.mondial = Math.min(100, siege.indicateurs.mondial + 5);
  } else {
    // Les droits d'entrée vont aux propriétaires NBA ; le rayonnement suit.
    siege.indicateurs.proprios = Math.min(100, siege.indicateurs.proprios + Math.min(6, droits / 1500));
    siege.indicateurs.mondial = Math.min(100, siege.indicateurs.mondial + 4);
  }
  siege.projets[id] = `${cfg.nom} lancée (${m.length} clubs)`;
  noter(ligue, li, `${cfg.nom} lancée avec ${m.length} clubs : première saison en ${li.saisonDebut - 1}-${String(li.saisonDebut).slice(2)}.`);
  publier(ligue, {
    type: 'evenement',
    equipes: [],
    joueurs: [],
    titre: `${cfg.icone} Historique : la ${cfg.nom} est lancée`,
    texte: `${m.length} clubs (${m
      .slice(0, 6)
      .map((x) => nomClub(li, x.id))
      .join(', ')}…) disputeront la première saison. ${
      dev
        ? `Chaque club ouvre une académie : la ${LIGUE} investira ${li.conditions.investissement ?? 3} M$ par club et par an (salles, formation, diffusion des matchs).`
        : `${droits.toLocaleString('fr-FR')} millions de dollars de droits d’entrée.`
    }`,
    importance: 3,
  });
  notifier(ligue, {
    cat: 'siege',
    titre: `${cfg.icone} ${cfg.nom} est lancée !`,
    texte: `${m.length} clubs, première saison en ${li.saisonDebut}.`,
    page: 'liguesinter',
  });
  const rng = rngInter(ligue, `conflit-${id}`);
  ouvrirDossier(
    ligue,
    siege,
    {
      cle: `inter-conflit-${id}`,
      dep: 'juridique',
      titre: `${cfg.icone} ${cfg.concurrente[0].toUpperCase()}${cfg.concurrente.slice(1)} contre-attaque`,
      texte: dev
        ? `${cfg.concurrente[0].toUpperCase()}${cfg.concurrente.slice(1)} craint d’être marginalisée et menace de priver les joueurs de la ${cfg.nom} de leurs sélections nationales. Les fédérations hésitent.`
        : `Furieuse de voir partir ses clubs, ${cfg.concurrente} menace de sanctions les joueurs et les clubs de la ${cfg.nom} et saisit la justice. Les fédérations nationales hésitent.`,
      echeance: instant(ligue) + 21,
      options: [
        {
          libelle: 'Négocier un accord (calendrier commun, indemnités)',
          effets: { image: 2, mondial: 1, proprios: -0.5 },
          cout: 2,
          revenus: dev ? -2 : -Math.round(li.conditions.droitEntree * 0.04),
        },
        { libelle: 'Aller au tribunal', effets: { proprios: 1, image: -1.5, joueurs: -0.5 }, cout: 4 },
        { libelle: 'Ignorer : nos clubs sont libres', effets: { image: -2.5, mondial: -1, proprios: 0.5 } },
      ],
    },
    rng,
  );
  return null;
}

// ---------------------------------------------------------------------------------------------------------
// La saison des ligues internationales
// ---------------------------------------------------------------------------------------------------------

/** Calendrier aller-retour (méthode du cercle). */
function calendrierAllerRetour(ids: string[]): [string, string][][] {
  const l = [...ids];
  if (l.length % 2) l.push('');
  const n = l.length;
  const aller: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const journee: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = l[i];
      const b = l[n - 1 - i];
      if (a && b) journee.push(r % 2 ? [b, a] : [a, b]);
    }
    aller.push(journee);
    l.splice(1, 0, l.pop()!);
  }
  return [...aller, ...aller.map((j) => j.map(([a, b]) => [b, a] as [string, string]))];
}

function jouer(li: LigueInter, rng: Aleatoire, dom: string, ext: string, neutre = false): MatchInter {
  const nd = li.clubs.find((x) => x.id === dom)?.niveau ?? 60;
  const ne = li.clubs.find((x) => x.id === ext)?.niveau ?? 60;
  const p = 1 / (1 + Math.exp(-((nd + (neutre ? 0 : 2.5) - ne) / 4.5)));
  const base = li.id === 'europe' ? 81 : 75;
  const domGagne = rng.chance(p);
  const ecart = rng.entier(1, 20);
  const perdant = Math.round(base - ecart / 2 + rng.normale(0, 6));
  return domGagne ? { dom, ext, sd: perdant + ecart, se: perdant } : { dom, ext, sd: perdant, se: perdant + ecart };
}

export function classementInter(li: LigueInter): LigneClassementInter[] {
  const s = li.courante;
  if (!s) return [];
  const t = new Map<string, LigneClassementInter>();
  for (const id of new Set(s.calendrier.flat().flat())) t.set(id, { id, v: 0, d: 0, pour: 0, contre: 0 });
  for (const m of s.resultats.flat()) {
    const a = t.get(m.dom)!;
    const b = t.get(m.ext)!;
    if (!a || !b) continue;
    a.pour += m.sd;
    a.contre += m.se;
    b.pour += m.se;
    b.contre += m.sd;
    if (m.sd > m.se) {
      a.v++;
      b.d++;
    } else {
      a.d++;
      b.v++;
    }
  }
  return [...t.values()].sort((a, b) => b.v - a.v || b.pour - b.contre - (a.pour - a.contre));
}

function nouvelleSaisonInter(ligue: Ligue, li: LigueInter) {
  const ids = membres(li).map((x) => x.id);
  li.courante = { saison: ligue.saison, calendrier: calendrierAllerRetour(ids), journee: 0, resultats: [], phase: 'reguliere' };
  // Revenus de la saison : popularité des clubs et part de la NBA.
  const siege = siegeDe(ligue);
  const cfg = CONFIG_INTER[li.id];
  let revenus: number;
  if (estDeveloppement(li)) {
    // La NBA investit dans chaque club ; les clubs, eux, gagnent de l'argent (billetterie, sponsors, diffusion).
    const invest = li.conditions.investissement ?? 3;
    for (const x of membres(li)) x.revenusClub = revenusDuClub(x, invest, siege.indicateurs.mondial);
    revenus = -membres(li).length * invest;
  } else {
    const brut = membres(li).reduce((s, x) => s + cfg.revenuParClub * (0.6 + x.popularite / 125), 0);
    revenus = Math.round(brut * (li.conditions.partage / 25) * (1 + (siege.indicateurs.mondial - 60) / 200));
  }
  siege.revenus += revenus - li.revenus;
  li.revenus = revenus;
  noter(ligue, li, `Coup d’envoi de la saison ${ligue.saison} (${ids.length} clubs, ${li.courante.calendrier.length} journées).`);
}

/** Revenus annuels d'un club de la ligue de développement (M$). */
export function revenusDuClub(x: ClubInter, invest: number, mondial: number): number {
  return Math.round((x.moyens / 12 + x.popularite / 18 + invest * 0.6) * (1 + (mondial - 60) / 150) * 10) / 10;
}

function serie(li: LigueInter, rng: Aleatoire, a: string, b: string): SerieInter {
  const s: SerieInter = { a, b, va: 0, vb: 0 };
  let k = 0;
  while (s.va < 3 && s.vb < 3) {
    const domA = k % 2 === 0 || k === 4;
    const m = domA ? jouer(li, rng, a, b) : jouer(li, rng, b, a);
    const gagneA = domA ? m.sd > m.se : m.se > m.sd;
    if (gagneA) s.va++;
    else s.vb++;
    k++;
  }
  return s;
}

function avancerSaisonInter(ligue: Ligue, li: LigueInter, journees: number): void {
  const s = li.courante!;
  const rng = rngInter(ligue, `semaine-${li.id}-${instant(ligue)}`);
  const cfg = CONFIG_INTER[li.id];
  for (let k = 0; k < journees; k++) {
    if (s.phase === 'reguliere') {
      const j = s.calendrier[s.journee];
      if (!j) {
        s.phase = 'playoffs';
        continue;
      }
      s.resultats.push(j.map(([a, b]) => jouer(li, rng, a, b)));
      s.journee++;
      if (s.journee >= s.calendrier.length) s.phase = 'playoffs';
    } else if (s.phase === 'playoffs') {
      const cl = classementInter(li).slice(0, 8);
      s.quarts = [0, 1, 2, 3].map((i) => serie(li, rng, cl[i].id, cl[7 - i].id));
      s.phase = 'finalFour';
      return;
    } else if (s.phase === 'finalFour') {
      const q = s.quarts!.map((x) => (x.va > x.vb ? x.a : x.b));
      const demies = [jouer(li, rng, q[0], q[3], true), jouer(li, rng, q[1], q[2], true)];
      const g = demies.map((m) => (m.sd > m.se ? m.dom : m.ext));
      const finale = jouer(li, rng, g[0], g[1], true);
      s.finalFour = { demies, finale };
      s.champion = finale.sd > finale.se ? finale.dom : finale.ext;
      s.finaliste = s.champion === finale.dom ? finale.ext : finale.dom;
      s.phase = 'terminee';
      cloturerSaisonInter(ligue, li);
      publier(ligue, {
        type: 'evenement',
        equipes: [],
        joueurs: [],
        titre: `${cfg.icone} ${nomClub(li, s.champion)} remporte la ${cfg.nom} ${ligue.saison}`,
        texte: `Victoire ${Math.max(finale.sd, finale.se)}-${Math.min(finale.sd, finale.se)} en finale du Final Four contre ${nomClub(li, s.finaliste)}.`,
        importance: 2,
      });
      notifier(ligue, {
        cat: 'siege',
        titre: `${cfg.icone} ${nomClub(li, s.champion)} champion de la ${cfg.nom}`,
        texte: `Final Four : ${nomClub(li, s.champion)} bat ${nomClub(li, s.finaliste)}.`,
        page: 'liguesinter',
      });
      return;
    }
  }
}

export function audienceInter(li: LigueInter): number {
  const m = membres(li);
  const pop = m.reduce((s, x) => s + x.popularite, 0) / Math.max(1, m.length);
  return Math.round((li.id === 'europe' ? 0.25 + pop / 160 : 0.15 + pop / 260) * 100) / 100;
}

function cloturerSaisonInter(ligue: Ligue, li: LigueInter) {
  const s = li.courante!;
  const rng = rngInter(ligue, `cloture-${li.id}-${ligue.saison}`);
  const cl = classementInter(li);
  li.palmares.push({ saison: s.saison, champion: s.champion!, finaliste: s.finaliste!, revenus: li.revenus, audience: audienceInter(li) });
  // Les clubs évoluent : résultats, argent, popularité.
  cl.forEach((l, i) => {
    const club = li.clubs.find((x) => x.id === l.id);
    if (!club) return;
    const pct = l.v / Math.max(1, l.v + l.d);
    const invest = estDeveloppement(li) ? (li.conditions.investissement ?? 3) : 0;
    // Dans la ligue de développement, la visibilité (matchs diffusés, académies) fait grandir tous les clubs.
    club.popularite = Math.max(20, Math.min(99, club.popularite + (pct - 0.5) * 8 + (l.id === s.champion ? 4 : 0) + invest * 0.6 + rng.normale(0, 1.5)));
    club.niveau = Math.max(50, Math.min(82, club.niveau + (club.moyens - 60) / 60 + invest * 0.25 + (i < 4 ? 0.5 : 0) + rng.normale(0, 1.2)));
    if (invest) club.moyens = Math.min(95, club.moyens + invest * 0.8 + club.popularite / 60);
  });
  const siege = siegeDe(ligue);
  siege.indicateurs.mondial = Math.min(100, siege.indicateurs.mondial + 1);
  if (estDeveloppement(li)) bilanAcademies(ligue, li, rng);
  noter(ligue, li, `Saison ${s.saison} terminée : ${nomClub(li, s.champion!)} champion.`);
  dossierSaisonInter(ligue, siege, li, cl, rng);
}

const POSTES = ['meneur', 'arrière', 'ailier', 'ailier fort', 'pivot'];

/** Fin de saison de la ligue de développement : jeunes formés, prospects repérés, une révélation à la une. */
function bilanAcademies(ligue: Ligue, li: LigueInter, rng: Aleatoire) {
  const siege = siegeDe(ligue);
  const cfg = CONFIG_INTER[li.id];
  const invest = li.conditions.investissement ?? 3;
  const m = membres(li);
  const formes = m.reduce((t) => t + Math.round(12 + invest * 4 + rng.normale(0, 3)), 0);
  const reperes = Math.max(1, Math.round(m.length * (0.25 + invest * 0.08) + rng.normale(0, 1)));
  const revenusClubs = Math.round(m.reduce((t, x) => t + (x.revenusClub ?? 0), 0));
  const club = m[rng.entier(0, m.length - 1)];
  const o = ORIGINES_INTER.find((x) => x.pays.includes('SN')) ?? ORIGINES_INTER[0];
  const nom = `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
  const revelation = club ? `${nom}, ${POSTES[rng.entier(0, 4)]} de ${rng.entier(17, 19)} ans (${nomClub(li, club.id)})` : undefined;
  const a = (li.academie ??= { formes: 0, reperes: 0, saisons: [] });
  a.formes += formes;
  a.reperes += reperes;
  a.saisons.push({ saison: ligue.saison, formes, reperes, revenusClubs, revelation });
  if (a.saisons.length > 20) a.saisons.shift();
  siege.indicateurs.mondial = Math.min(100, siege.indicateurs.mondial + 1 + invest / 6);
  siege.indicateurs.image = Math.min(100, siege.indicateurs.image + 0.5 + invest / 6);
  siege.indicateurs.joueurs = Math.min(100, siege.indicateurs.joueurs + 0.5);
  noter(ligue, li, `Académies : ${formes} jeunes formés, ${reperes} prospects suivis par les recruteurs ${LIGUE}. Les clubs ont gagné ${revenusClubs} M$.`);
  if (revelation)
    publier(ligue, {
      type: 'evenement',
      equipes: [],
      joueurs: [],
      titre: `${cfg.icone} La révélation des académies : ${nom}`,
      texte: `Formé à l’académie de ${nomClub(li, club.id)}, ${revelation.split(', ')[1].replace(/ \(.*\)/, '')} attire déjà les recruteurs ${LIGUE}. Cette saison, ${reperes} jeunes de la ${cfg.nom} ont été repérés et les clubs ont généré ${revenusClubs} M$ de revenus.`,
      importance: 2,
    });
}

/** Un dossier par saison : un club en difficulté, ou un candidat qui frappe à la porte. */
function dossierSaisonInter(ligue: Ligue, siege: Siege, li: LigueInter, cl: LigneClassementInter[], rng: Aleatoire) {
  const cfg = CONFIG_INTER[li.id];
  const fragile = membres(li)
    .filter((x) => !x.permanent || x.moyens < 50)
    .sort((a, b) => a.moyens + a.popularite - (b.moyens + b.popularite))[0];
  const candidat = li.clubs
    .filter((x) => x.statut === 'partant' || x.statut === 'hesitant' || (x.statut === 'inconnu' && x.fidelite < 45))
    .sort((a, b) => b.popularite - a.popularite)[0];
  if (fragile && rng.chance(0.55) && cl.findIndex((l) => l.id === fragile.id) >= cl.length / 2) {
    const aide = li.id === 'europe' ? 4 : 2;
    ouvrirDossier(
      ligue,
      siege,
      {
        cle: `inter-faillite-${li.id}-${ligue.saison}`,
        dep: 'international',
        titre: `${cfg.icone} ${nomClub(li, fragile.id)} au bord de la faillite`,
        texte: `Mauvaise saison, salle à moitié vide : ${fragile.proprio} ne peut plus payer les salaires. Il demande une aide de la ligue, sinon le club se retire de la ${cfg.nom}.`,
        echeance: instant(ligue) + 20,
        equipes: [],
        options: [
          {
            libelle: `Aider le club (${aide} M$)`,
            effets: { mondial: 1, image: 0.5, proprios: -0.5 },
            cout: aide,
            actions: [{ type: 'inter', inter: { op: 'aider', ligue: li.id, club: fragile.id } }],
          },
          {
            libelle: 'Le laisser partir et inviter un remplaçant',
            effets: { mondial: -0.5, proprios: 0.5 },
            actions: [{ type: 'inter', inter: { op: 'exclure', ligue: li.id, club: fragile.id, remplacant: candidat?.id } }],
          },
        ],
      },
      rng,
    );
  } else if (candidat && membres(li).length < cfg.max) {
    ouvrirDossier(
      ligue,
      siege,
      {
        cle: `inter-candidat-${li.id}-${ligue.saison}`,
        dep: 'international',
        titre: `${cfg.icone} ${nomClub(li, candidat.id)} veut rejoindre la ${cfg.nom}`,
        texte: estDeveloppement(li)
          ? `${candidat.proprio} a vu les académies grandir et demande à rejoindre la ligue la saison prochaine. Il faudra financer une académie de plus.`
          : `${candidat.proprio} a vu le succès de la ligue et demande à la rejoindre la saison prochaine. Les clubs actuels craignent de partager le gâteau.`,
        echeance: instant(ligue) + 20,
        options: [
          {
            libelle: 'Accepter : la ligue s’agrandit',
            effets: { mondial: 1.5, proprios: 0.5 },
            revenus: estDeveloppement(li) ? -(li.conditions.investissement ?? 3) : Math.round(cfg.revenuParClub * 0.6 * (li.conditions.partage / 25)),
            actions: [{ type: 'inter', inter: { op: 'admettre', ligue: li.id, club: candidat.id } }],
          },
          { libelle: 'Refuser : on garde une ligue fermée', effets: { mondial: -0.5, image: -0.5 } },
        ],
      },
      rng,
    );
  }
}

export type ActionInter =
  | { op: 'demarrer'; ligue: IdLigueInter }
  | { op: 'aider'; ligue: IdLigueInter; club: string }
  | { op: 'exclure'; ligue: IdLigueInter; club: string; remplacant?: string }
  | { op: 'admettre'; ligue: IdLigueInter; club: string };

export function appliquerActionInter(ligue: Ligue, _siege: Siege, a: ActionInter): string {
  const li = ligueInter(ligue, a.ligue);
  if (a.op === 'demarrer') {
    if (li.etape !== 'projet') return '';
    demarrer(ligue, li);
    return `Consultations ouvertes pour la ${CONFIG_INTER[a.ligue].nom} : rencontre les propriétaires depuis la page des ligues internationales.`;
  }
  const club = li.clubs.find((x) => x.id === a.club);
  if (!club) return '';
  switch (a.op) {
    case 'aider':
      club.moyens = Math.min(100, club.moyens + 12);
      return `${nomClub(li, club.id)} est sauvé.`;
    case 'exclure': {
      club.statut = 'parti';
      club.permanent = false;
      const r = a.remplacant ? li.clubs.find((x) => x.id === a.remplacant) : undefined;
      if (r) {
        r.statut = 'membre';
        return `${nomClub(li, club.id)} quitte la ligue ; ${nomClub(li, r.id)} prend sa place.`;
      }
      return `${nomClub(li, club.id)} quitte la ligue.`;
    }
    case 'admettre':
      club.statut = 'membre';
      return `${nomClub(li, club.id)} jouera dans la ${CONFIG_INTER[a.ligue].nom} la saison prochaine.`;
  }
}

/** Chaque semaine : une journée (ou deux pour finir à temps), puis playoffs et Final Four. */
export function semaineLiguesInter(ligue: Ligue): void {
  const ligues = ligue.siege?.ligues;
  if (!ligues) return;
  for (const li of Object.values(ligues)) {
    if (!li || li.etape !== 'active' || li.saisonDebut === undefined || ligue.saison < li.saisonDebut) continue;
    if (ligue.phase !== 'saison' && ligue.phase !== 'playin' && ligue.phase !== 'playoffs' && ligue.phase !== 'terminee') continue;
    if (!li.courante || li.courante.saison !== ligue.saison) {
      if (ligue.phase !== 'saison') continue;
      nouvelleSaisonInter(ligue, li);
    }
    const s = li.courante!;
    if (s.phase === 'terminee') continue;
    if (ligue.phase === 'terminee') {
      while (li.courante!.phase !== 'terminee') avancerSaisonInter(ligue, li, 40);
      continue;
    }
    const restantes = s.calendrier.length - s.journee;
    const semaines = Math.max(1, Math.floor((168 - ligue.jour) / 7));
    const n = ligue.phase === 'saison' ? Math.max(1, Math.ceil(restantes / semaines)) : 1;
    // Les playoffs européens attendent la fin de la saison régulière NBA.
    if (s.phase !== 'reguliere' && ligue.phase === 'saison') continue;
    avancerSaisonInter(ligue, li, n);
  }
}

/** Effet sur l'indicateur mondial (cible) : les ligues lancées font rayonner la NBA. */
export function bonusMondialLigues(ligue: Ligue): number {
  const ligues = ligue.siege?.ligues;
  if (!ligues) return 0;
  let b = 0;
  for (const li of Object.values(ligues)) {
    if (!li) continue;
    if (li.etape === 'consultations') b += 1;
    if (li.etape === 'active') b += li.id === 'europe' ? 4 : 3.5 + (li.conditions.investissement ?? 3) / 2;
  }
  return b;
}

export const derniersResultats = (li: LigueInter): MatchInter[] => li.courante?.resultats[li.courante.resultats.length - 1] ?? [];
