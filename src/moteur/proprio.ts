// Le proprio (cahier des charges, sections 4, 5 et 11) : il te recrute, fixe la vision et le budget,
// te donne un objectif chaque saison et te juge dessus. Si sa confiance s'effondre, il te renvoie ;
// d'autres clubs te font alors des offres selon ta réputation.

import { masseSalariale, seuilsCap, taxeDeLuxe } from './contrats';
import { ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import { effectif, type Ligue } from './saison';
import { billetterieSaison, boutique, droitsTV, fraisSalle, sponsorsSaison } from './salles';
import { directiveStaff, noteStaff, staffInitial } from './staff';
import { forcesEquipes, statutEquipe, type StatutEquipe } from './trades';

export type PersonnaliteProprio = 'gagnant' | 'patient' | 'econome' | 'flambeur';
export type Objectif = 'developper' | 'playin' | 'playoffs' | 'deuxiemeTour' | 'finaleConf' | 'finale' | 'titre';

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
  evaluations: EvaluationProprio[];
}

export interface OffreEmploi {
  equipeId: string;
  objectif: Objectif;
  budgetStaff: number;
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
  playin: 'Atteindre au moins le play-in',
  playoffs: 'Se qualifier pour les playoffs',
  deuxiemeTour: 'Atteindre le 2e tour des playoffs',
  finaleConf: 'Atteindre la finale de conférence',
  finale: 'Atteindre la finale NBA',
  titre: 'Gagner le titre',
};

const NIVEAU: Record<Objectif, number> = { developper: 0, playin: 1, playoffs: 2, deuxiemeTour: 3, finaleConf: 4, finale: 5, titre: 6 };
const PAR_NIVEAU = Object.keys(NIVEAU) as Objectif[];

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
  if (ligue.phase === 'saison') p.objectif = objectifSaison(ligue, ligue.equipeJoueur, p.personnalite, p.vision);
  return { acceptee: true, message: `${p.nom} accepte : « ${v.libelle}. Je te jugerai là-dessus. »` };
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
  const salaires = masseSalariale(effectif(ligue, id));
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
  if (p.objectif === 'developper') {
    const part = partMinutesJeunes(ligue);
    const ok = part >= 0.35;
    delta = ok ? 8 : -10;
    commentaires.push(
      ok
        ? `Les jeunes ont joué ${Math.round(part * 100)} % des minutes : le projet avance.`
        : `Seulement ${Math.round(part * 100)} % des minutes pour les jeunes : ce n’était pas le plan.`,
    );
    if (niveau >= 2) {
      delta += 4;
      commentaires.push('Et en plus, les playoffs : belle surprise.');
    }
  } else {
    const ecart = niveau - NIVEAU[p.objectif];
    delta = ecart >= 0 ? 6 + ecart * 4 : Math.max(-22, ecart * 8);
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
  if (f.taxe > 0 && p.personnalite === 'econome') {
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
  const ev: EvaluationProprio = { saison: ligue.saison, objectif: p.objectif, resultat, delta, confianceApres: p.confiance, commentaires };
  p.evaluations.push(ev);
  // Vision terminée (réalisée ou échue) : le proprio en fixe une nouvelle.
  if (vis.atteinte || ligue.saison >= echeanceVision(vis)) {
    const a = ambitionAttendue(statutEquipe(ligue, ligue.equipeJoueur), p.personnalite);
    const nv = VISIONS.find((x) => x.ambition === a)!;
    p.vision = { ans: nv.ans, cible: nv.cible, depuis: ligue.saison + 1 };
  }
  preparerEmploi(ligue, p.confiance < 25, niveau >= NIVEAU[p.objectif]);
  return ev;
}

/** Offres d'emploi : forcées si tu es renvoyé, possibles si ta réputation est bonne et ta saison réussie. */
function preparerEmploi(ligue: Ligue, licencie: boolean, reussite: boolean): void {
  const c = ligue.coach;
  if (!c) return;
  const rng = new Aleatoire((hacher('emploi' + ligue.saison) ^ ligue.graine) >>> 0);
  if (licencie) c.reputation = Math.max(0, c.reputation - 6);
  else if (!(c.reputation >= 60 && reussite && rng.chance(0.4))) {
    ligue.emploi = undefined;
    return;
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
      return { equipeId: f.id, objectif: pr.objectif, budgetStaff: budgetStaffPour(ligue, pr, f.id) };
    }),
  };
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
}

/** Tu refuses les offres (impossible si tu as été renvoyé). */
export function refuserOffres(ligue: Ligue): void {
  if (ligue.emploi?.licencie) throw new Error('Tu as été renvoyé : choisis un nouveau club.');
  ligue.emploi = undefined;
}

/** Début de saison : objectif fixé d'après l'effectif construit pendant l'été, budget staff renouvelé. */
export function debutSaisonProprio(ligue: Ligue): void {
  const p = ligue.proprio;
  if (!p) return;
  p.objectif = objectifSaison(ligue, ligue.equipeJoueur, p.personnalite, p.vision);
}

export function nouveauBudget(ligue: Ligue): void {
  if (ligue.proprio) ligue.budgetStaff = budgetStaffPour(ligue, ligue.proprio);
}
