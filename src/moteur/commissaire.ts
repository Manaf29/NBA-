import { LIGUE } from './marque';
// Réunion annuelle du commissaire (l'été) : le commissaire met parfois un changement de règle au vote
// (rarement deux, et certaines années aucun), tu peux en proposer un, et les propriétaires des 30 (ou 32)
// équipes votent ; tu y représentes ton propriétaire. Les propriétaires tiennent au statu quo : la plupart des
// propositions sont rejetées. Il faut les trois
// quarts des voix, comme pour les vraies règles de la NBA. Chaque équipe vote selon son intérêt
// (une équipe en reconstruction n'aime pas qu'on touche à la loterie, une petite équipe tient
// aux recettes des matchs…). Les changements adoptés s'appliquent dès la saison qui vient.

import { publier } from './actualites';
import { notifier } from './notifications';
import { LIBELLE_FORMAT, type FormatSaison } from './calendrier';
import { LIBELLE_LOTERIE, type SystemeLoterie } from './draft';
import { Aleatoire, hacher } from './rng';
import { forcesEquipes, statutEquipe, type StatutEquipe } from './trades';
import { estCommissaire, type Ligue } from './saison';
import { poidsPolitique } from './siege';

export type CleRegle = 'loterie' | 'format' | 'deadline' | 'playin';

export const LIBELLE_DEADLINE: Record<string, string> = {
  '0.55': 'Avancée (vers la mi-janvier)',
  '0.635': `Début février (actuelle ${LIGUE})`,
  '0.72': 'Repoussée (fin février)',
};
export const LIBELLE_PLAYIN: Record<string, string> = {
  oui: 'Avec play-in (7e à 10e)',
  non: 'Sans play-in (top 8 directement qualifiés)',
};

export const REGLES: Record<CleRegle, { nom: string; options: Record<string, string> }> = {
  // getters : évite un souci d'ordre de chargement des modules (imports circulaires)
  loterie: {
    nom: 'Loterie de la draft',
    get options() {
      return LIBELLE_LOTERIE;
    },
  },
  format: {
    nom: 'Format de la saison',
    get options() {
      return LIBELLE_FORMAT;
    },
  },
  deadline: { nom: 'Date de la trade deadline', options: LIBELLE_DEADLINE },
  playin: { nom: 'Tournoi de play-in', options: LIBELLE_PLAYIN },
};

export interface Proposition {
  id: string;
  cle: CleRegle;
  valeur: string;
  auteur: 'commissaire' | 'toi';
  /** pourquoi le commissaire la met au vote */
  motif?: string;
  /** vote de ton équipe (sinon ton assistant vote selon l'intérêt du club) */
  monVote?: boolean;
  /** résultat, une fois la réunion tenue */
  pour?: string[];
  contre?: string[];
  adoptee?: boolean;
}

export interface ReunionAnnuelle {
  saison: number;
  propositions: Proposition[];
  tenue: boolean;
}

/** Le commissaire de la NBA. */
export const COMMISSAIRE = 'Adam Sterling';

export const MAJORITE = 0.75;
/** Méfiance des propriétaires envers tout changement. */
const STATU_QUO = 0.2;

/** Valeur actuelle d'une règle, sous forme de texte. */
export function valeurActuelle(ligue: Ligue, cle: CleRegle): string {
  const r = ligue.reglages ?? {};
  switch (cle) {
    case 'loterie':
      return r.loterie ?? 'nba2019';
    case 'format':
      return r.format ?? 'nba';
    case 'deadline':
      return String(r.deadline ?? 0.635);
    case 'playin':
      return r.playin === false ? 'non' : 'oui';
  }
}

function appliquer(ligue: Ligue, cle: CleRegle, valeur: string) {
  const r = (ligue.reglages ??= {});
  if (cle === 'loterie') r.loterie = valeur as SystemeLoterie;
  else if (cle === 'format') r.format = valeur as FormatSaison;
  else if (cle === 'deadline') r.deadline = Number(valeur);
  else r.playin = valeur === 'oui';
}

export function reunionAnnuelle(ligue: Ligue): ReunionAnnuelle | undefined {
  return (ligue.reunionsAnnuelles ?? []).find((r) => r.saison === ligue.saison);
}

/** Pourquoi le commissaire propose ce changement. */
function motifCommissaire(cle: CleRegle, valeur: string, actuelle: string): string {
  switch (cle) {
    case 'deadline':
      return Number(valeur) > Number(actuelle)
        ? 'Plusieurs GM se plaignent de devoir trancher trop tôt : le commissaire veut leur laisser quelques semaines de plus pour juger leur saison.'
        : 'Le commissaire veut limiter les reventes de mi-saison et stabiliser les effectifs plus tôt.';
    case 'loterie':
      return valeur === 'ancien'
        ? 'Certains petits marchés estiment que la loterie actuelle ne les aide plus à reconstruire.'
        : 'Le commissaire veut décourager encore plus le tanking.';
    case 'format':
      return valeur === 'nba'
        ? 'Les diffuseurs réclament le retour au calendrier complet.'
        : 'L’association des joueurs réclame moins de matchs pour limiter les blessures.';
    case 'playin':
      return valeur === 'non'
        ? 'Des voix s’élèvent contre un play-in jugé injuste pour les 7e et 8e.'
        : 'Le play-in a fait grimper les audiences de fin de saison : le commissaire veut le rétablir.';
  }
}

/** L'été, le commissaire convoque la réunion : souvent un seul changement au vote, parfois deux, certaines années aucun. */
export function preparerReunionAnnuelle(ligue: Ligue): ReunionAnnuelle | null {
  if (ligue.phase !== 'intersaison') return null;
  const existante = reunionAnnuelle(ligue);
  if (existante) return existante;
  const rng = new Aleatoire(hacher(`commissaire-${ligue.id}-${ligue.saison}`));
  const precedentes = new Set((ligue.reunionsAnnuelles ?? []).filter((r) => r.saison === ligue.saison - 1).flatMap((r) => r.propositions.map((p) => p.cle)));
  const cles = (Object.keys(REGLES) as CleRegle[]).filter((c) => !precedentes.has(c));
  const tirage = rng.suivant();
  // Mode Commissaire : le commissaire, c'est toi ; personne ne propose à ta place.
  const nb = estCommissaire(ligue) ? 0 : tirage < 0.3 ? 0 : tirage < 0.85 ? 1 : 2;
  const choisies: CleRegle[] = [];
  while (choisies.length < nb && cles.length) choisies.push(cles.splice(Math.floor(rng.suivant() * cles.length), 1)[0]);
  const propositions: Proposition[] = choisies.map((cle, i) => {
    const autres = Object.keys(REGLES[cle].options).filter((v) => v !== valeurActuelle(ligue, cle));
    const valeur = autres[Math.floor(rng.suivant() * autres.length)];
    return { id: `${ligue.saison}-c${i}`, cle, valeur, auteur: 'commissaire', motif: motifCommissaire(cle, valeur, valeurActuelle(ligue, cle)) };
  });
  const r: ReunionAnnuelle = { saison: ligue.saison, propositions, tenue: false };
  (ligue.reunionsAnnuelles ??= []).push(r);
  if (ligue.reunionsAnnuelles.length > 15) ligue.reunionsAnnuelles.shift();
  if (estCommissaire(ligue)) {
    notifier(ligue, {
      cat: 'siege',
      titre: '🗳️ Réunion annuelle des propriétaires',
      texte: 'Le Board of Governors se réunit avant la saison. Tu peux mettre jusqu’à trois changements de règles au vote (il faut les trois quarts des voix).',
      page: 'commissaire',
    });
    return r;
  }
  notifier(ligue, {
    cat: 'proprio',
    titre: 'Réunion des propriétaires convoquée',
    texte: propositions.length
      ? `Le commissaire met ${propositions.length === 1 ? 'un changement' : 'deux changements'} au vote. Tu y représentes ton propriétaire : c'est toi qui votes, et tu peux faire ta propre proposition.`
      : 'Le commissaire ne propose aucun changement cette année. Tu y représentes ton propriétaire et tu peux faire ta propre proposition.',
    page: 'commissaire',
  });
  return r;
}

/** Tu peux mettre un changement au vote (un par été). */
export function proposer(ligue: Ligue, cle: CleRegle, valeur: string): string | null {
  if (estCommissaire(ligue)) return proposerCommissaire(ligue, cle, valeur);
  const r = preparerReunionAnnuelle(ligue);
  if (!r || r.tenue) return 'La réunion annuelle n’est pas ouverte.';
  if (r.propositions.some((p) => p.auteur === 'toi')) return 'Tu as déjà fait ta proposition cette année.';
  if (r.propositions.some((p) => p.cle === cle)) return 'Cette règle est déjà au vote.';
  if (!(valeur in REGLES[cle].options) || valeur === valeurActuelle(ligue, cle)) return 'Propose une valeur différente de la règle actuelle.';
  r.propositions.push({ id: `${ligue.saison}-toi`, cle, valeur, auteur: 'toi', monVote: true });
  return null;
}

/** Mode Commissaire : tu mets une règle au vote de la prochaine réunion (trois au plus), même en pleine saison. */
export function proposerCommissaire(ligue: Ligue, cle: CleRegle, valeur: string): string | null {
  const saison = ligue.phase === 'intersaison' ? ligue.saison : ligue.saison + 1;
  const liste = (ligue.reunionsAnnuelles ??= []);
  let r = liste.find((x) => x.saison === saison);
  if (!r) {
    r = { saison, propositions: [], tenue: false };
    liste.push(r);
    if (liste.length > 15) liste.shift();
  }
  if (r.tenue) return 'La réunion de cette année est déjà passée.';
  if (r.propositions.length >= 3) return 'Trois propositions au plus par réunion.';
  if (r.propositions.some((p) => p.cle === cle)) return 'Cette règle est déjà au vote.';
  if (!(valeur in REGLES[cle].options) || valeur === valeurActuelle(ligue, cle)) return 'Propose une valeur différente de la règle actuelle.';
  r.propositions.push({ id: `${saison}-c${r.propositions.length}`, cle, valeur, auteur: 'toi' });
  return null;
}

/** Retirer une de tes propositions avant le vote. */
export function retirerProposition(ligue: Ligue, id: string): void {
  for (const r of ligue.reunionsAnnuelles ?? []) if (!r.tenue) r.propositions = r.propositions.filter((p) => p.id !== id);
}

export function voter(ligue: Ligue, propositionId: string, pour: boolean): void {
  const p = reunionAnnuelle(ligue)?.propositions.find((x) => x.id === propositionId);
  if (p && !reunionAnnuelle(ligue)!.tenue) p.monVote = pour;
}

/** Intérêt d'une équipe pour un changement (> 0 : pour), avant l'aléa propre à chaque propriétaire. */
export function interet(ligue: Ligue, cle: CleRegle, valeur: string, statut: StatutEquipe, rangSaison: number, n: number): number {
  const actuelle = valeurActuelle(ligue, cle);
  const reconstruction = statut === 'reconstruction';
  const haut = statut === 'contender' || statut === 'playoffs';
  switch (cle) {
    case 'loterie':
      if (valeur === 'ancien') return reconstruction ? 0.5 : haut ? -0.5 : -0.25; // favorise le tanking
      if (valeur === '321') return reconstruction ? -0.6 : haut ? 0.3 : 0.05; // loterie aplatie
      return actuelle === 'ancien' ? (reconstruction ? -0.3 : 0.35) : reconstruction ? 0.4 : 0.1;
    case 'format':
      // Moins de matchs, moins de recettes : les propriétaires y tiennent.
      if (valeur === 'nba') return 0.45;
      return haut ? -0.2 : -0.5;
    case 'deadline':
      // Changer la date sans raison n'intéresse presque personne.
      if (Number(valeur) > Number(actuelle)) return haut || reconstruction ? 0.12 : -0.1;
      return -0.15;
    case 'playin': {
      const bulle = rangSaison > n * 0.2 && rangSaison <= n * 0.4; // 7e à 12e environ : vit du play-in
      if (valeur === 'non') return bulle ? -0.7 : haut ? 0.15 : -0.3;
      return bulle ? 0.6 : 0.2;
    }
  }
}

/** Ce que l'intérêt de ton club conseille de voter. */
export function voteConseille(ligue: Ligue, p: Proposition): boolean {
  const bilans = ligue.bilansSaisons?.find((b) => b.saison === ligue.saison - 1)?.bilans ?? {};
  const classement = Object.entries(bilans)
    .sort((a, b) => b[1].v - a[1].v)
    .map(([id]) => id);
  const n = ligue.equipes.length;
  const rang = classement.indexOf(ligue.equipeJoueur) + 1 || n / 2;
  return interet(ligue, p.cle, p.valeur, statutEquipe(ligue, ligue.equipeJoueur, forcesEquipes(ligue)), rang, n) > 0;
}

/** Mode Commissaire : le pointage du directeur juridique (voix pour attendues, sans l'aléa de chaque propriétaire). */
export function pointageVoix(ligue: Ligue, p: Proposition): number {
  const forces = forcesEquipes(ligue);
  const bilans = ligue.bilansSaisons?.find((b) => b.saison === ligue.saison - 1)?.bilans ?? {};
  const classement = Object.entries(bilans)
    .sort((a, b) => b[1].v - a[1].v)
    .map(([id]) => id);
  const n = ligue.equipes.length;
  const lobby = poidsPolitique(ligue);
  let pour = 0;
  for (const e of ligue.equipes) {
    const rang = classement.indexOf(e.id) + 1 || n / 2;
    const score = interet(ligue, p.cle, p.valeur, statutEquipe(ligue, e.id, forces), rang, n) - STATU_QUO + lobby;
    // Probabilité de voter pour, avec l'aléa (écart-type 0,3) de chaque propriétaire.
    pour += 1 / (1 + Math.exp(-score / 0.18));
  }
  return Math.round(pour);
}

/** Tient la réunion : chaque propriétaire vote, les règles adoptées changent. */
export function tenirReunionAnnuelle(ligue: Ligue): ReunionAnnuelle | null {
  const r = preparerReunionAnnuelle(ligue);
  if (!r || r.tenue) return r;
  const rng = new Aleatoire(hacher(`vote-${ligue.id}-${ligue.saison}`));
  const forces = forcesEquipes(ligue);
  const bilans = ligue.bilansSaisons?.find((b) => b.saison === ligue.saison - 1)?.bilans ?? {};
  const classement = Object.entries(bilans)
    .sort((a, b) => b[1].v - a[1].v)
    .map(([id]) => id);
  const n = ligue.equipes.length;
  const moi = ligue.equipeJoueur;
  // Ton poids politique : un GM réputé et populaire convainc les indécis de voter sa proposition.
  const lobby = estCommissaire(ligue) ? poidsPolitique(ligue) : (ligue.coach.reputation + ligue.coach.popularite - 100) / 250;
  for (const p of r.propositions) {
    p.pour = [];
    p.contre = [];
    for (const e of ligue.equipes) {
      let oui: boolean;
      if (e.id === moi) {
        const rang = classement.indexOf(e.id) + 1 || n / 2;
        oui = p.monVote ?? interet(ligue, p.cle, p.valeur, statutEquipe(ligue, e.id, forces), rang, n) > 0;
      } else {
        const rang = classement.indexOf(e.id) + 1 || n / 2;
        // Les propriétaires tiennent au statu quo : il faut un vrai intérêt pour changer une règle.
        const score =
          interet(ligue, p.cle, p.valeur, statutEquipe(ligue, e.id, forces), rang, n) - STATU_QUO + rng.normale(0, 0.3) + (p.auteur === 'toi' ? lobby : 0.05);
        oui = score > 0;
      }
      (oui ? p.pour : p.contre).push(e.id);
    }
    p.adoptee = p.pour.length >= Math.ceil(n * MAJORITE);
    const libelle = `${REGLES[p.cle].nom} : ${REGLES[p.cle].options[p.valeur]}`;
    if (p.adoptee) appliquer(ligue, p.cle, p.valeur);
    if (p.auteur === 'toi' && estCommissaire(ligue) && ligue.siege) {
      const i = ligue.siege.indicateurs;
      i.proprios = Math.max(0, Math.min(100, i.proprios + (p.adoptee ? 1 : -2)));
    } else if (p.auteur === 'toi') ligue.coach.reputation = Math.max(0, Math.min(100, ligue.coach.reputation + (p.adoptee ? 2 : -1)));
    publier(ligue, {
      type: 'evenement',
      jour: 0,
      titre: `Réunion des propriétaires : ${p.adoptee ? 'adopté' : 'rejeté'} (${p.pour.length}-${p.contre.length})`,
      texte: `${libelle}. Proposition ${p.auteur === 'toi' ? (estCommissaire(ligue) ? 'du commissaire' : `de ${ligue.coach.nom}`) : 'du commissaire'} ; il fallait ${Math.ceil(n * MAJORITE)} voix.`,
      equipes: p.auteur === 'toi' ? [moi] : [],
      joueurs: [],
      importance: p.adoptee ? 2 : 1,
    });
  }
  r.tenue = true;
  return r;
}
