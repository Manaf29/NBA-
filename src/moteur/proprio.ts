import { LIGUE } from './marque';
// Le proprio (cahier des charges, sections 4, 5 et 11) : il te recrute, fixe la vision et le budget,
// te donne un objectif chaque saison et te juge dessus. Si sa confiance s'effondre, il te renvoie ;
// d'autres clubs te font alors des offres selon ta réputation.

import { masseCoupes, masseSalariale, seuilsCap, taxeDeLuxe } from './contrats';
import { ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import { effectif, matchsSaison, type Ligue } from './saison';
import { notifier } from './notifications';
import { billetterieSaison, boutique, droitsTV, fraisSalle, sponsorsSaison } from './salles';
import { directiveStaff, noteStaff, staffInitial } from './staff';
import { forcesEquipes, statutEquipe, type StatutEquipe } from './trades';

export type PersonnaliteProprio = 'gagnant' | 'patient' | 'econome' | 'flambeur';
export type Objectif = 'developper' | 'victoires' | 'playin' | 'playoffs' | 'deuxiemeTour' | 'finaleConf' | 'finale' | 'titre';

export interface Vision {
  /** horizon en saisons (2, 5 ou 10) */
  ans: 2 | 5 | 10;
  cible: Objectif;
  /** première saison de la vision */
  depuis: number;
  /** saison où la cible a été atteinte */
  atteinte?: number;
}

export interface EvaluationProprio {
  saison: number;
  objectif: Objectif;
  /** libellé complet (avec le nombre de victoires visé) */
  libelle?: string;
  resultat: string;
  delta: number;
  confianceApres: number;
  commentaires: string[];
}

export interface Proprio {
  nom: string;
  personnalite: PersonnaliteProprio;
  /** 0-100 : sous 25 en fin de saison, tu es renvoyé */
  confiance: number;
  objectif: Objectif;
  vision: Vision;
  /** saison de la dernière négociation de la vision (une par saison) */
  visionNegociee?: number;
  /** objectif « victoires » : nombre de matchs à gagner */
  cibleVictoires?: number;
  /** saison où l'objectif a été négocié (une discussion par saison) */
  objectifNegocie?: number;
  /** contre-proposition du proprio en attente de ta réponse */
  contreOffre?: { objectif: Objectif; cibleVictoires?: number };
  evaluations: EvaluationProprio[];
  /** budgets discutés pour la saison suivante (staff, feu vert pour la taxe de luxe) */
  budgets?: import('./carriereGM').DiscussionBudget;
}

export interface OffreEmploi {
  equipeId: string;
  objectif: Objectif;
  budgetStaff: number;
  /** salaire annuel proposé et durée (anciennes sauvegardes : absents) */
  salaire?: number;
  ans?: number;
}

export interface Emploi {
  saison: number;
  licencie: boolean;
  offres: OffreEmploi[];
}

export const LIBELLE_PERSONNALITE: Record<PersonnaliteProprio, { nom: string; description: string }> = {
  gagnant: { nom: 'Gagnant', description: 'Veut des résultats tout de suite et pardonne mal les échecs.' },
  patient: { nom: 'Patient', description: 'Accepte un projet long et juge sur la durée.' },
  econome: { nom: 'Économe', description: 'Surveille les dépenses : la taxe de luxe le met en colère.' },
  flambeur: { nom: 'Flambeur', description: 'Dépense sans compter si l’équipe gagne : gros budget staff.' },
};

export const LIBELLE_OBJECTIF: Record<Objectif, string> = {
  developper: 'Développer les jeunes (au moins 35 % des minutes aux 24 ans et moins)',
  victoires: 'Gagner un nombre de matchs fixé',
  playin: 'Atteindre au moins le play-in',
  playoffs: 'Se qualifier pour les playoffs',
  deuxiemeTour: 'Atteindre le 2e tour des playoffs',
  finaleConf: 'Atteindre la finale de conférence',
  finale: `Atteindre la finale ${LIGUE}`,
  titre: 'Gagner le titre',
};

const NIVEAU: Record<Objectif, number> = { developper: 0, victoires: 1, playin: 1, playoffs: 2, deuxiemeTour: 3, finaleConf: 4, finale: 5, titre: 6 };
const PAR_NIVEAU: Objectif[] = ['developper', 'playin', 'playoffs', 'deuxiemeTour', 'finaleConf', 'finale', 'titre'];

/** Libellé de l'objectif de ton proprio (avec le nombre de victoires s'il y en a un). */
export function libelleObjectif(o: { objectif: Objectif; cibleVictoires?: number }): string {
  if (o.objectif === 'victoires') return `Gagner au moins ${o.cibleVictoires ?? 0} matchs`;
  if (o.objectif === 'developper' && o.cibleVictoires) return `Développer les jeunes et gagner au moins ${o.cibleVictoires} matchs`;
  return LIBELLE_OBJECTIF[o.objectif];
}

/**
 * Pénalité proportionnelle à l'écart avec l'objectif (taux = réalisé / demandé) : à 90 % presque rien, à 80 %
 * une petite baisse, puis de plus en plus fort ; il faut être très loin du compte pour une grosse sanction.
 */
export function sanctionProportionnelle(taux: number): number {
  if (taux >= 1) return 0;
  if (taux >= 0.9) return -1;
  if (taux >= 0.8) return -2;
  if (taux >= 0.6) return -Math.round(3 + (0.8 - taux) * 25); // -3 à -8
  return -Math.round(Math.min(20, 9 + (0.6 - taux) * 30)); // -9 à -20
}

/** L'objectif fixé par le proprio : pour une équipe en reconstruction, « développer » se combine souvent avec un nombre de victoires. */
function fixerObjectifAuto(ligue: Ligue, p: Proprio, equipeId: string): void {
  p.objectif = objectifSaison(ligue, equipeId, p.personnalite, p.vision);
  p.cibleVictoires = undefined;
  if (p.objectif === 'developper') {
    const rng = new Aleatoire((hacher(`cible-${equipeId}-${ligue.saison}`) ^ ligue.graine) >>> 0);
    const part = p.personnalite === 'patient' ? 0 : p.personnalite === 'gagnant' ? 0.3 : rng.chance(0.75) ? [0.18, 0.22, 0.25][rng.entier(0, 2)] : 0;
    if (part) p.cibleVictoires = Math.round(matchsSaison(ligue) * part);
  }
}

/** Niveau atteint selon le résultat de la saison (même échelle que les objectifs). */
export function niveauResultat(resultat: string): number {
  return (
    { 'Pas de playoffs': 0, 'Éliminé au play-in': 1, '1er tour des playoffs': 2, '2e tour des playoffs': 3, 'Finale de conférence': 4, Finale: 5, Champion: 6 }[
      resultat
    ] ?? 0
  );
}

/** Les visions que tu peux proposer, de la plus ambitieuse à la plus patiente. */
export const VISIONS: { ans: 2 | 5 | 10; cible: Objectif; libelle: string; ambition: number }[] = [
  { ans: 2, cible: 'titre', libelle: 'Gagner le titre d’ici 2 ans', ambition: 3 },
  { ans: 5, cible: 'titre', libelle: 'Gagner le titre d’ici 5 ans', ambition: 2 },
  { ans: 5, cible: 'finaleConf', libelle: 'Atteindre la finale de conférence d’ici 5 ans', ambition: 1 },
  { ans: 10, cible: 'titre', libelle: 'Reconstruire : titre d’ici 10 ans', ambition: 0 },
];

export function libelleVision(v: Vision): string {
  return VISIONS.find((x) => x.ans === v.ans && x.cible === v.cible)?.libelle ?? `${LIBELLE_OBJECTIF[v.cible]} d’ici ${v.ans} ans`;
}

export function echeanceVision(v: Vision): number {
  return v.depuis + v.ans - 1;
}

const GRANDS_MARCHES = new Set(['LAL', 'LAC', 'NYK', 'BKN', 'GSW', 'MIA', 'CHI', 'BOS', 'PHI', 'DAL', 'HOU', 'TOR']);

/** Ambition que le proprio attend selon le statut de l'équipe et son caractère (0 à 3). */
function ambitionAttendue(statut: StatutEquipe, p: PersonnaliteProprio): number {
  const base = { contender: 3, playoffs: 2, milieu: 1, reconstruction: 0 }[statut];
  return Math.max(0, Math.min(3, base + (p === 'gagnant' ? 1 : p === 'patient' ? -1 : 0)));
}

function ambitionVision(v: Pick<Vision, 'ans' | 'cible'>): number {
  return VISIONS.find((x) => x.ans === v.ans && x.cible === v.cible)?.ambition ?? 1;
}

/** Objectif de la saison : d'après le statut de l'équipe, corrigé par la vision (une vision patiente baisse l'objectif). */
export function objectifSaison(ligue: Ligue, equipeId: string, personnalite: PersonnaliteProprio, vision?: Pick<Vision, 'ans' | 'cible'>): Objectif {
  const forces = forcesEquipes(ligue);
  const statut = statutEquipe(ligue, equipeId, forces);
  const rang = forces.findIndex((f) => f.id === equipeId);
  let n = { contender: rang < 2 ? 6 : 5, playoffs: rang < 10 ? 3 : 2, milieu: 1, reconstruction: 0 }[statut];
  if (personnalite === 'gagnant' && n < 6) n++;
  if (vision) n += Math.max(-1, Math.min(1, ambitionVision(vision) - ambitionAttendue(statut, personnalite)));
  return PAR_NIVEAU[Math.max(0, Math.min(6, n))];
}

/** Nom du propriétaire de n'importe quel club (stable dans la partie ; le tien est dans ligue.proprio). */
export function nomProprietaire(ligue: Ligue, equipeId: string): string {
  if (equipeId === ligue.equipeJoueur && ligue.proprio) return ligue.proprio.nom;
  const nouveau = ligue.rachats?.nouveauxProprios[equipeId];
  if (nouveau) return nouveau;
  const rng = new Aleatoire((hacher('proprio' + equipeId) ^ ligue.graine) >>> 0);
  const o = ORIGINES_US;
  return `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
}

/** Proprio d'un club (personnalité stable par équipe et par partie). */
export function creerProprio(ligue: Ligue, equipeId: string): Proprio {
  const rng = new Aleatoire((hacher('proprio' + equipeId) ^ ligue.graine) >>> 0);
  const o = ORIGINES_US;
  const nom = `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
  const personnalite = (['gagnant', 'patient', 'econome', 'flambeur'] as const)[rng.entier(0, 3)];
  const statut = statutEquipe(ligue, equipeId);
  const a = ambitionAttendue(statut, personnalite);
  const v = VISIONS.find((x) => x.ambition === a)!;
  const vision: Vision = { ans: v.ans, cible: v.cible, depuis: ligue.saison };
  return { nom, personnalite, confiance: 60, objectif: objectifSaison(ligue, equipeId, personnalite, vision), vision, evaluations: [] };
}

/** Quand peut-on discuter de la vision ? À l'intersaison ou avant le premier match de la saison, une fois par saison. */
export function negociationPossible(ligue: Ligue): boolean {
  const p = ligue.proprio;
  const saisonVisee = ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison;
  if (!p || p.visionNegociee === saisonVisee) return false;
  return ligue.phase === 'intersaison' || ligue.phase === 'terminee' || (ligue.phase === 'saison' && Object.keys(ligue.resultats).length === 0);
}

/**
 * Tu proposes une vision ; le proprio l'accepte si elle colle à ses attentes (statut du club, caractère).
 * Ton sens de la négociation lui fait accepter un projet un cran plus patient.
 */
export function proposerVision(ligue: Ligue, choix: number): { acceptee: boolean; message: string } {
  const p = ligue.proprio;
  const v = VISIONS[choix];
  if (!p || !v) return { acceptee: false, message: 'Proposition invalide.' };
  if (!negociationPossible(ligue)) return { acceptee: false, message: 'Le proprio a déjà fixé la vision pour cette saison.' };
  const saisonVisee = ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison;
  p.visionNegociee = saisonVisee;
  const statut = statutEquipe(ligue, ligue.equipeJoueur);
  const attendu = ambitionAttendue(statut, p.personnalite);
  const tolerance = (ligue.coach?.attributs.negociation ?? 60) >= 75 ? 1 : 0;
  if (v.ambition < attendu - tolerance) {
    p.confiance = Math.max(0, p.confiance - 3);
    return { acceptee: false, message: `${p.nom} refuse : « Ce n’est pas assez ambitieux pour ce club. » La vision actuelle est maintenue.` };
  }
  const memeVision = p.vision.ans === v.ans && p.vision.cible === v.cible;
  if (!memeVision) p.vision = { ans: v.ans, cible: v.cible, depuis: saisonVisee };
  if (v.ambition > attendu) p.confiance = Math.min(100, p.confiance + 4); // l'ambition lui plaît… mais l'objectif monte
  if (ligue.phase === 'saison' && p.objectifNegocie !== ligue.saison) fixerObjectifAuto(ligue, p, ligue.equipeJoueur);
  return { acceptee: true, message: `${p.nom} accepte : « ${v.libelle}. Je te jugerai là-dessus. »` };
}

// ---------- Négocier l'objectif de la saison ----------

export interface OptionObjectif {
  objectif: Objectif;
  cibleVictoires?: number;
  libelle: string;
  /** difficulté sur l'échelle des objectifs (0 : développer, 6 : titre) */
  niveau: number;
}

/** Niveau équivalent d'un objectif de victoires (part des matchs gagnés). */
function niveauVictoires(cible: number, matchs: number): number {
  return Math.max(0, Math.min(6, (cible / Math.max(1, matchs) - 0.3) / 0.11));
}

function niveauOption(o: { objectif: Objectif; cibleVictoires?: number }, matchs: number): number {
  if (o.objectif === 'developper' && o.cibleVictoires) return Math.min(1.2, 0.3 + niveauVictoires(o.cibleVictoires, matchs) * 0.5);
  return o.objectif === 'victoires' ? niveauVictoires(o.cibleVictoires ?? 0, matchs) : NIVEAU[o.objectif];
}

/** Tout ce que tu peux proposer : développer les jeunes, un nombre de victoires, ou un résultat en playoffs. */
export function objectifsProposables(ligue: Ligue): OptionObjectif[] {
  const matchs = matchsSaison(ligue);
  const options: OptionObjectif[] = [{ objectif: 'developper', libelle: LIBELLE_OBJECTIF.developper, niveau: 0 }];
  for (const part of [0.15, 0.2, 0.25, 0.3]) {
    const n = Math.round(matchs * part);
    const o = { objectif: 'developper' as const, cibleVictoires: n };
    options.push({ ...o, libelle: libelleObjectif(o), niveau: niveauOption(o, matchs) });
  }
  for (const part of [0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6]) {
    const n = Math.round(matchs * part);
    options.push({ objectif: 'victoires', cibleVictoires: n, libelle: `Gagner au moins ${n} matchs`, niveau: niveauVictoires(n, matchs) });
  }
  for (const o of ['playin', 'playoffs', 'deuxiemeTour', 'finaleConf', 'finale', 'titre'] as const)
    options.push({ objectif: o, libelle: LIBELLE_OBJECTIF[o], niveau: NIVEAU[o] });
  return options;
}

/** On ne discute l'objectif qu'avant ton premier match de la saison, une fois. */
export function negociationObjectifPossible(ligue: Ligue): boolean {
  const p = ligue.proprio;
  if (!p || ligue.phase !== 'saison' || p.objectifNegocie === ligue.saison) return false;
  const moi = ligue.equipeJoueur;
  return !Object.values(ligue.resultats).some((r) => r.domicile === moi || r.exterieur === moi);
}

export type ReponseObjectif = { issue: 'accepte' | 'contre' | 'refuse'; message: string };

/**
 * Tu proposes un autre objectif. Assez proche de ce qu'il attend : il accepte. Trop bas : il propose un juste
 * milieu (que tu acceptes ou non). Beaucoup trop bas : il refuse. Plus ambitieux : il accepte avec plaisir.
 */
export function proposerObjectif(ligue: Ligue, choix: { objectif: Objectif; cibleVictoires?: number }): ReponseObjectif {
  const p = ligue.proprio;
  if (!p || !negociationObjectifPossible(ligue)) return { issue: 'refuse', message: 'L’objectif de la saison est déjà fixé.' };
  if (p.contreOffre) return { issue: 'contre', message: `${p.nom} attend ta réponse à sa proposition : ${libelleObjectif(p.contreOffre).toLowerCase()}.` };
  const matchs = matchsSaison(ligue);
  const attendu = niveauOption(p, matchs);
  const propose = niveauOption(choix, matchs);
  const negociation = ligue.coach?.attributs.negociation ?? 60;
  const tolerance =
    0.4 +
    (negociation >= 75 ? 0.5 : negociation >= 60 ? 0.25 : 0) +
    (p.personnalite === 'patient' ? 0.4 : p.personnalite === 'gagnant' ? -0.2 : 0) +
    (p.confiance >= 70 ? 0.3 : 0);
  // Développer les jeunes : il l'accepte volontiers si l'effectif est jeune.
  const jeunes = Object.values(ligue.joueurs).filter((j) => j.equipeId === ligue.equipeJoueur && j.age <= 24).length;
  const bonusJeunes = choix.objectif === 'developper' && jeunes >= 5 ? 0.6 : 0;
  const libelle = libelleObjectif(choix);
  const fixer = (o: { objectif: Objectif; cibleVictoires?: number }) => {
    p.objectif = o.objectif;
    p.cibleVictoires = o.objectif === 'victoires' || o.objectif === 'developper' ? o.cibleVictoires : undefined;
    p.objectifNegocie = ligue.saison;
    p.contreOffre = undefined;
  };
  if (propose >= attendu - tolerance - bonusJeunes) {
    const plusAmbitieux = propose > attendu + 0.3;
    if (plusAmbitieux) p.confiance = Math.min(100, p.confiance + 3);
    fixer(choix);
    return {
      issue: 'accepte',
      message: plusAmbitieux
        ? `${p.nom} : « J’aime cette ambition. Va pour : ${libelle.toLowerCase()}. »`
        : `${p.nom} : « D’accord, ça me paraît juste : ${libelle.toLowerCase()}. »`,
    };
  }
  if (propose >= attendu - 2.2) {
    // Juste milieu : l'option la plus proche de la moyenne des deux.
    const cible = (attendu + propose) / 2;
    const options = objectifsProposables(ligue).filter((o) => o.objectif !== 'developper');
    const milieu = options.sort((a, b) => Math.abs(a.niveau - cible) - Math.abs(b.niveau - cible))[0];
    p.contreOffre = { objectif: milieu.objectif, ...(milieu.cibleVictoires ? { cibleVictoires: milieu.cibleVictoires } : {}) };
    return { issue: 'contre', message: `${p.nom} : « C’est trop peu pour moi. Coupons la poire en deux : ${milieu.libelle.toLowerCase()} ? »` };
  }
  p.objectifNegocie = ligue.saison;
  p.confiance = Math.max(0, p.confiance - 3);
  return { issue: 'refuse', message: `${p.nom} : « Hors de question. On garde mon objectif : ${libelleObjectif(p).toLowerCase()}. »` };
}

/** Ta réponse à sa contre-proposition : tu acceptes, ou tu gardes son objectif de départ. */
export function repondreContreOffre(ligue: Ligue, accepter: boolean): string {
  const p = ligue.proprio;
  if (!p?.contreOffre) return '';
  if (accepter) {
    p.objectif = p.contreOffre.objectif;
    p.cibleVictoires = p.contreOffre.cibleVictoires;
  }
  p.contreOffre = undefined;
  p.objectifNegocie = ligue.saison;
  return accepter ? `Marché conclu : ${libelleObjectif(p).toLowerCase()}.` : `On garde l’objectif de départ : ${libelleObjectif(p).toLowerCase()}.`;
}

/** Part des minutes de ton équipe jouées par les 24 ans et moins. */
export function partMinutesJeunes(ligue: Ligue): number {
  let total = 0;
  let jeunes = 0;
  for (const s of Object.values(ligue.stats.saison)) {
    if (s.equipeId !== ligue.equipeJoueur) continue;
    total += s.sec;
    if ((ligue.joueurs[s.joueurId]?.age ?? 30) <= 24) jeunes += s.sec;
  }
  return total ? jeunes / total : 0;
}

export interface Finances {
  revenus: number;
  billetterie: number;
  sponsors: number;
  tv: number;
  boutique: number;
  /** prime de la ligue pour le parcours en playoffs */
  primePlayoffs: number;
  salaires: number;
  taxe: number;
  staff: number;
  /** entretien de la salle et remboursement des travaux */
  salle: number;
  resultat: number;
  /** taux de remplissage moyen de la salle */
  remplissage: number;
}

/** Finances de la saison : billetterie (salle), sponsors, droits TV, boutique ; salaires, taxe, staff, salle. */
export function finances(ligue: Ligue, _victoires: number, niveau: number, id = ligue.equipeJoueur): Finances {
  const echelle = seuilsCap(ligue.saison).cap / seuilsCap(2027).cap;
  const b = billetterieSaison(ligue, id);
  const sponsors = sponsorsSaison(ligue, id);
  const tv = droitsTV(ligue, id);
  const shop = boutique(ligue, id);
  const primePlayoffs = Math.max(0, niveau - 1) * 4e6 * echelle;
  const revenus = b.prevue + sponsors + tv + shop + primePlayoffs;
  const salaires = masseSalariale(effectif(ligue, id)) + masseCoupes(ligue, id);
  const taxe = taxeDeLuxe(salaires, ligue.saison);
  const staff = id === ligue.equipeJoueur ? ligue.staff.reduce((s, m) => s + m.salaire, 0) : 9e6 * echelle;
  const fs = fraisSalle(ligue, id);
  const salle = fs.entretien + fs.remboursement;
  return {
    revenus,
    billetterie: b.prevue,
    sponsors,
    tv,
    boutique: shop,
    primePlayoffs,
    salaires,
    taxe,
    staff,
    salle,
    resultat: revenus - salaires - taxe - staff - salle,
    remplissage: b.remplissage,
  };
}

/** Budget staff de la saison suivante : marché, caractère du proprio, directeur financier, confiance. */
export function budgetStaffPour(ligue: Ligue, p: Proprio, equipeId = ligue.equipeJoueur): number {
  const perso = { gagnant: 1.1, patient: 1, econome: 0.85, flambeur: 1.25 }[p.personnalite];
  const financier = equipeId === ligue.equipeJoueur ? noteStaff(ligue, equipeId, 'financier') : 60;
  const dir = directiveStaff(ligue, equipeId, 'financier');
  const consigne = dir === 'prudence' ? 0.95 : dir === 'investir' ? 1.06 : 1;
  const b = 9e6 * (GRANDS_MARCHES.has(equipeId) ? 1.15 : 1) * perso * (1 + (financier - 60) / 200) * (0.9 + p.confiance / 500) * consigne;
  return Math.round(b / 1e5) * 1e5;
}

/**
 * Évaluation de fin de saison (après les playoffs) : objectif de la saison, vision, finances.
 * Sous 25 de confiance, le proprio te renvoie et d'autres clubs te font des offres.
 */
export function evaluerSaison(ligue: Ligue, resultat: string, v: number): EvaluationProprio | null {
  const p = ligue.proprio;
  if (!p) return null;
  // Tu es propriétaire de ta franchise : personne ne peut te renvoyer.
  if (ligue.rachats?.propriete?.equipeId === ligue.equipeJoueur) {
    p.confiance = 100;
    return null;
  }
  const commentaires: string[] = [];
  const niveau = niveauResultat(resultat);
  let delta: number;
  let reussi = niveau >= NIVEAU[p.objectif];
  if (p.objectif === 'victoires') {
    const cible = p.cibleVictoires ?? 0;
    reussi = v >= cible;
    const taux = cible ? v / cible : 1;
    delta = reussi ? 6 + Math.min(10, Math.floor((v - cible) / 3) * 2) : sanctionProportionnelle(taux);
    commentaires.push(
      reussi
        ? `${v} victoires pour ${cible} demandées : contrat rempli.`
        : taux >= 0.8
          ? `${v} victoires pour ${cible} demandées : pas loin, je ne t’en tiens pas rigueur.`
          : `${v} victoires seulement, j’en attendais ${cible}.`,
    );
    if (niveau >= 2) {
      delta += 4;
      commentaires.push('Et en plus, les playoffs : belle surprise.');
    }
  } else if (p.objectif === 'developper') {
    const part = partMinutesJeunes(ligue);
    const tauxJeunes = Math.min(1.2, part / 0.35);
    const cible = p.cibleVictoires ?? 0;
    const tauxV = cible ? Math.min(1.2, v / cible) : 1;
    // Objectif combiné : jugé sur les deux, en proportion.
    const taux = cible ? (tauxJeunes + tauxV) / 2 : tauxJeunes;
    reussi = tauxJeunes >= 1 && tauxV >= 1;
    delta = reussi ? 8 : taux >= 1 ? 2 : sanctionProportionnelle(taux);
    commentaires.push(
      tauxJeunes >= 1
        ? `Les jeunes ont joué ${Math.round(part * 100)} % des minutes : le projet avance.`
        : tauxJeunes >= 0.85
          ? `Les jeunes ont joué ${Math.round(part * 100)} % des minutes, presque les 35 % voulus : c’est correct.`
          : `Seulement ${Math.round(part * 100)} % des minutes pour les jeunes : ce n’était pas le plan.`,
    );
    if (cible) commentaires.push(v >= cible ? `${v} victoires pour ${cible} demandées : c’est rempli.` : `${v} victoires pour ${cible} demandées.`);
    if (niveau >= 2) {
      delta += 4;
      commentaires.push('Et en plus, les playoffs : belle surprise.');
    }
  } else {
    const ecart = niveau - NIVEAU[p.objectif];
    // Manqué de peu (un tour) : petite baisse ; largement manqué : sanction plus lourde.
    delta = ecart >= 0 ? 6 + ecart * 4 : ecart === -1 ? -3 : Math.max(-20, ecart * 6 + 2);
    commentaires.push(
      ecart > 0 ? 'Objectif dépassé : bravo.' : ecart === 0 ? 'Objectif atteint.' : ecart === -1 ? 'Objectif manqué de peu.' : 'Objectif largement manqué.',
    );
  }
  if (delta < 0) delta *= p.personnalite === 'gagnant' ? 1.2 : p.personnalite === 'patient' ? 0.7 : 1;
  // Vision à long terme.
  const vis = p.vision;
  if (!vis.atteinte && niveau >= NIVEAU[vis.cible]) {
    vis.atteinte = ligue.saison;
    delta += 15;
    commentaires.push(`Vision réalisée (${libelleVision(vis).toLowerCase()}) !`);
  } else if (!vis.atteinte && ligue.saison >= echeanceVision(vis)) {
    delta -= 20;
    commentaires.push(`La vision (${libelleVision(vis).toLowerCase()}) n’est pas tenue.`);
  }
  // Finances.
  const f = finances(ligue, v, niveau);
  const feuVert = p.budgets?.saison === ligue.saison && !!p.budgets.taxe;
  if (f.taxe > 0 && feuVert) {
    commentaires.push('La taxe de luxe était prévue entre nous : pas de reproche.');
  } else if (f.taxe > 0 && p.personnalite === 'econome') {
    delta -= 10;
    commentaires.push('Tu as fait payer la taxe de luxe au club : inacceptable.');
  } else if (f.resultat < -40e6) {
    delta -= 5;
    commentaires.push('Les pertes financières sont trop lourdes.');
  } else if (f.resultat > 30e6 && (p.personnalite === 'econome' || directiveStaff(ligue, ligue.equipeJoueur, 'financier') === 'prudence')) {
    delta += 2;
    commentaires.push('Les comptes sont sains : j’apprécie.');
  }
  if (directiveStaff(ligue, ligue.equipeJoueur, 'financier') === 'investir' && p.personnalite === 'econome') delta -= 2;
  if (f.remplissage < 0.8) {
    delta -= 2;
    commentaires.push(`La salle sonne creux (${Math.round(f.remplissage * 100)} % de remplissage).`);
  }
  delta = Math.round(Math.max(-30, Math.min(25, delta)));
  p.confiance = Math.max(0, Math.min(100, p.confiance + delta));
  const ev: EvaluationProprio = {
    saison: ligue.saison,
    objectif: p.objectif,
    libelle: libelleObjectif(p),
    resultat,
    delta,
    confianceApres: p.confiance,
    commentaires,
  };
  p.evaluations.push(ev);
  notifier(ligue, {
    cat: 'proprio',
    titre: `Bilan de saison du proprio : confiance ${delta >= 0 ? '+' : ''}${delta}`,
    texte: `Objectif : ${ev.libelle}. ${commentaires.join(' ')} Sa confiance est maintenant de ${p.confiance}/100.`,
    page: 'proprio',
  });
  // Vision terminée (réalisée ou échue) : le proprio en fixe une nouvelle.
  if (vis.atteinte || ligue.saison >= echeanceVision(vis)) {
    const a = ambitionAttendue(statutEquipe(ligue, ligue.equipeJoueur), p.personnalite);
    const nv = VISIONS.find((x) => x.ambition === a)!;
    p.vision = { ans: nv.ans, cible: nv.cible, depuis: ligue.saison + 1 };
  }
  preparerEmploi(ligue, p.confiance < 25, reussi);
  return ev;
}

/** Offres d'emploi : forcées si tu es renvoyé, possibles si ta réputation est bonne et ta saison réussie. */
function preparerEmploi(ligue: Ligue, licencie: boolean, reussite: boolean): void {
  const c = ligue.coach;
  if (!c) return;
  const rng = new Aleatoire((hacher('emploi' + ligue.saison) ^ ligue.graine) >>> 0);
  // Tes places dans les votes de GM / Coach de l'année cette saison (les autres clubs regardent).
  const rangs = (ligue.awards ?? [])
    .filter((a) => a.saison === ligue.saison && (a.type === 'gm' || a.type === 'coach'))
    .map((a) => a.votes.findIndex((x) => x.equipeId === ligue.equipeJoueur) + 1)
    .filter((r) => r > 0 && r <= 5);
  const finContrat = (ligue.contratGM?.fin ?? Infinity) <= ligue.saison;
  if (licencie) c.reputation = Math.max(0, c.reputation - 6);
  else {
    // Plus tu performes (réputation, saison réussie, distinctions), plus les franchises t'appellent.
    const chance = (c.reputation - 52) / 60 + (reussite ? 0.2 : 0) + (rangs.length ? 0.2 + (rangs.includes(1) ? 0.15 : 0) : 0) + (finContrat ? 0.25 : 0);
    if (c.reputation < 50 || !rng.chance(Math.max(0, Math.min(0.9, chance)))) {
      ligue.emploi = undefined;
      return;
    }
  }
  // Plus ta réputation est haute, plus les clubs qui t'appellent sont forts.
  const forces = forcesEquipes(ligue).filter((f) => f.id !== ligue.equipeJoueur);
  const r = c.reputation;
  const debut = r >= 75 ? 0 : r >= 55 ? 6 : r >= 40 ? 12 : 18;
  const pool = forces.slice(debut, Math.min(forces.length, debut + 12));
  rng.melanger(pool);
  const n = licencie ? (r >= 70 ? 3 : r >= 45 ? 2 : 1) : rng.entier(1, 2);
  ligue.emploi = {
    saison: ligue.saison,
    licencie,
    offres: pool.slice(0, n).map((f) => {
      const pr = creerProprio(ligue, f.id);
      // Salaire : au moins ta valeur de marché, et de quoi te faire bouger si tu es sous contrat.
      const marche = 1_500_000 + c.reputation * 85_000;
      const actuel = ligue.contratGM?.salaire ?? marche;
      const salaire =
        Math.round((Math.max(marche, licencie ? marche * 0.9 : actuel * (1.1 + rng.suivant() * 0.25)) * (1 + rangs.length * 0.05)) / 10_000) * 10_000;
      return { equipeId: f.id, objectif: pr.objectif, budgetStaff: budgetStaffPour(ligue, pr, f.id), salaire, ans: rng.entier(2, 4) };
    }),
  };
  if (!licencie && ligue.emploi.offres.length)
    notifier(ligue, {
      cat: 'direction',
      titre: `📞 ${ligue.emploi.offres.length > 1 ? `${ligue.emploi.offres.length} franchises te veulent` : 'Une franchise te veut'}`,
      texte: `Ta saison a tapé dans l’œil : ${ligue.emploi.offres.map((o) => ligue.equipes.find((e) => e.id === o.equipeId)?.nom ?? o.equipeId).join(', ')} ${ligue.emploi.offres.length > 1 ? 'te proposent' : 'te propose'} un contrat. Tu peux accepter, rester, ou t’en servir pour renégocier.`,
      page: 'proprio',
    });
}

/** Tu acceptes l'offre d'un autre club : nouveau proprio, nouveau staff. */
export function accepterOffre(ligue: Ligue, equipeId: string): void {
  const o = ligue.emploi?.offres.find((x) => x.equipeId === equipeId);
  if (!o) throw new Error('Offre introuvable.');
  if (ligue.tactiques) delete ligue.tactiques[ligue.equipeJoueur];
  ligue.equipeJoueur = equipeId;
  ligue.staff = staffInitial(ligue);
  ligue.proprio = creerProprio(ligue, equipeId);
  if (ligue.phase === 'terminee') ligue.proprio.vision.depuis = ligue.saison + 1;
  ligue.budgetStaff = o.budgetStaff;
  ligue.emploi = undefined;
  const debut = ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison;
  const ans = o.ans ?? 3;
  ligue.contratGM = {
    salaire: o.salaire ?? ligue.contratGM?.salaire ?? 1_500_000 + ligue.coach.reputation * 85_000,
    debut,
    fin: debut + ans - 1,
    signeLe: debut,
  };
}

/** Tu refuses les offres (impossible si tu as été renvoyé). */
export function refuserOffres(ligue: Ligue): void {
  if (ligue.emploi?.licencie) throw new Error('Tu as été renvoyé : choisis un nouveau club.');
  ligue.emploi = undefined;
}

/** Début de saison : objectif fixé d'après l'effectif construit pendant l'été, budget staff renouvelé. */
export function debutSaisonProprio(ligue: Ligue): void {
  const p = ligue.proprio;
  if (!p || p.objectifNegocie === ligue.saison) return; // objectif déjà discuté avec toi cette saison
  p.contreOffre = undefined;
  fixerObjectifAuto(ligue, p, ligue.equipeJoueur);
}

export function nouveauBudget(ligue: Ligue): void {
  const p = ligue.proprio;
  if (!p) return;
  // Hausse obtenue en discutant les budgets avec le proprio en fin de saison.
  const f = p.budgets?.saison === ligue.saison && p.budgets.facteurStaff ? p.budgets.facteurStaff : 1;
  ligue.budgetStaff = Math.round((budgetStaffPour(ligue, p) * f) / 1e5) * 1e5;
}
