// Projets du joueur (façon FM) : quand pense-t-il raccrocher, et que veut-il faire ensuite ?
// La retraite envisagée vient de la même logique que les vraies retraites de l'été (âge, longévité, niveau,
// contrat) : elle bouge d'une saison à l'autre. Le projet d'après-carrière dépend du caractère (QI, leadership,
// éthique) et du palmarès ; il se précise avec l'âge, et le joueur le suit la plupart du temps à sa retraite.

import { publier } from './actualites';
import { AGENT_LIBRE, chanceRetraite, saisonInitiale, starActuelle } from './intersaison';
import { notifier } from './notifications';
import { resumeCarriere, type VoieReconversion } from './reconversion';
import { bruitStable } from './rng';
import type { Ligue } from './saison';
import type { Joueur } from './types';

export type StatutRetraite = 'loin' | 'envisagee' | 'finSaison' | 'derniere';

export interface ProjetRetraite {
  statut: StatutRetraite;
  /** saison (année de fin) de la retraite envisagée */
  annee?: number;
  /** âge à ce moment-là */
  age?: number;
  texte: string;
}

export type ProjetVoie = VoieReconversion | 'famille';

export interface ProjetApres {
  voie: ProjetVoie;
  /** vague (jeune), penche (milieu de carrière), decide (fin de carrière) */
  certitude: 'vague' | 'penche' | 'decide';
  texte: string;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Joueurs qui ont annoncé que la saison en cours serait leur dernière. */
export function annonceDerniereSaison(ligue: Ligue, id: string): boolean {
  return !!ligue.dernieresSaisons?.[ligue.saison]?.includes(id);
}

/** Baisse de niveau attendue d'une saison à l'autre avec l'âge (projection, sans hasard). */
function declin(age: number): number {
  return age <= 30 ? 0 : age <= 33 ? 1.5 : 2.5;
}

/**
 * Projection de la retraite : on fait vieillir le joueur saison après saison (niveau qui baisse, contrat qui
 * s'écoule) avec la même chance de retraite que l'été, et on retient l'âge où il a plus d'une chance sur deux
 * d'avoir raccroché.
 */
export function retraiteEnvisagee(ligue: Ligue, j: Joueur): ProjetRetraite {
  if (annonceDerniereSaison(ligue, j.id)) return { statut: 'derniere', annee: ligue.saison, age: j.age, texte: 'A annoncé que ce sera sa dernière saison' };
  if (j.age < 29) return { statut: 'loin', texte: 'Ne pense pas à la retraite' };
  const protege = (saison: number) => saison < saisonInitiale(ligue) + 2 && starActuelle(j);
  let survie = 1;
  const clone: Joueur = { ...j, contrat: j.contrat ? { ...j.contrat } : j.contrat };
  for (let k = 0; k <= 12; k++) {
    const saison = ligue.saison + k;
    const p = protege(saison) ? 0 : chanceRetraite(clone);
    if (k === 0 && p >= 0.5) return { statut: 'finSaison', annee: saison, age: clone.age, texte: 'Envisage d’arrêter à la fin de la saison' };
    survie *= 1 - p;
    if (survie <= 0.5) {
      if (k >= 8) break;
      return {
        statut: 'envisagee',
        annee: saison,
        age: clone.age,
        texte: k === 0 ? 'Pourrait arrêter à la fin de la saison' : `Retraite envisagée vers ${saison} (à ${clone.age} ans)`,
      };
    }
    // Saison suivante : un an de plus, un peu moins fort, une année de contrat en moins.
    clone.age++;
    clone.general = Math.max(40, clone.general - declin(clone.age));
    if (clone.contrat) {
      clone.contrat = { ...clone.contrat, annees: clone.contrat.annees - 1 };
      if (clone.contrat.annees <= 0) clone.contrat = undefined as unknown as Joueur['contrat'];
    }
    if (clone.equipeId === AGENT_LIBRE) clone.equipeId = '';
  }
  return { statut: 'loin', texte: 'Ne pense pas encore à la retraite' };
}

const TEXTES: Record<ProjetVoie, { tendance: string; penche: string; decide: string }> = {
  coach: { tendance: 'plutôt tenté par le coaching', penche: 'Aimerait devenir entraîneur', decide: 'Veut devenir head coach' },
  assistant: {
    tendance: 'aime transmettre aux plus jeunes',
    penche: 'Se voit bien assistant ou au développement des jeunes',
    decide: 'Veut devenir assistant coach',
  },
  gm: { tendance: 's’intéresse à la gestion d’un club', penche: 'Vise un poste de GM', decide: 'Veut diriger une franchise (GM)' },
  dirigeant: { tendance: 's’intéresse au business du basket', penche: 'Se verrait dirigeant dans un club', decide: 'Veut devenir dirigeant d’un club' },
  consultant: { tendance: 'à l’aise devant les caméras', penche: 'Se voit consultant à la télé', decide: 'Veut devenir consultant à la télé' },
  famille: {
    tendance: 'pas sûr de rester dans le basket',
    penche: 'Pense quitter le basket pour profiter de sa famille',
    decide: 'Veut quitter le basket et profiter de sa famille',
  },
};

const HORS_BASKET: { tendance: string; penche: string; decide: string }[] = [
  TEXTES.famille,
  { tendance: 'attiré par les affaires', penche: 'Pense se lancer dans les affaires', decide: 'Veut quitter le basket pour se lancer dans les affaires' },
  {
    tendance: 'très engagé pour sa ville natale',
    penche: 'Pense se consacrer à sa fondation',
    decide: 'Veut quitter le basket et se consacrer à sa fondation',
  },
  {
    tendance: 'pas sûr de rester dans le basket',
    penche: 'Ne se voit pas rester dans le basket',
    decide: 'Veut tourner la page du basket et profiter de sa famille',
  },
];

/** Les légendes ont un avenir tout tracé (mêmes voies que les reconversions). */
export const VOIES_CONNUES: Record<string, VoieReconversion> = {
  'lebrun-jaymes': 'gm',
  'chris-paul': 'coach',
  'stefan-kurry': 'dirigeant',
  'kevyn-durrant': 'gm',
  'al-horforde': 'assistant',
  'mike-connely': 'assistant',
  'kyle-lowry': 'coach',
  'draymon-greene': 'consultant',
  'jrue-holliday': 'assistant',
  'russell-westbrook': 'dirigeant',
  'jaymes-hardin': 'consultant',
};

/** Probabilité de rester dans le basket après la carrière (même formule que les reconversions). */
export function chanceResterBasket(j: Joueur, c: { saisons: number; allStar: number }): number {
  const cerveau = (j.attributs.qi + j.attributs.leadership) / 2;
  return clamp(0.08 + (cerveau - 60) / 70 + (c.saisons >= 10 ? 0.12 : c.saisons >= 6 ? 0.05 : -0.05) + c.allStar * 0.02, 0.03, 0.8);
}

/** Poids de chaque métier selon le caractère et le palmarès. */
export function poidsVoies(j: Joueur, c: { allStar: number; titres: number }): [VoieReconversion, number][] {
  const a = j.attributs;
  return [
    ['assistant', 3],
    ['coach', 1 + Math.max(0, a.leadership - 65) / 8 + Math.max(0, a.qi - 70) / 10],
    ['gm', 0.5 + Math.max(0, a.qi - 72) / 8 + c.allStar * 0.15],
    ['dirigeant', 0.5 + c.allStar * 0.2],
    ['consultant', 0.6 + c.allStar * 0.25 + c.titres * 0.2],
  ];
}

/** Voie choisie à partir d'un tirage u ∈ [0, 1[. */
export function choisirVoie(poids: [VoieReconversion, number][], u: number): VoieReconversion {
  const total = poids.reduce((s, x) => s + x[1], 0);
  let cumul = 0;
  for (const [v, w] of poids) {
    cumul += w / total;
    if (u < cumul) return v;
  }
  return poids[poids.length - 1][0];
}

/** Projet d'après-carrière : déterministe pour un joueur donné (il évolue avec sa carrière, pas au hasard). */
export function projetApresCarriere(ligue: Ligue, j: Joueur): ProjetApres {
  const c = resumeCarriere(ligue, j);
  const u = (s: string) => (bruitStable(j.id, s) + 1) / 2;
  let voie = (VOIES_CONNUES[j.id] ??
    (u('projet-reste') < chanceResterBasket(j, c) ? choisirVoie(poidsVoies(j, c), u('projet-voie')) : 'famille')) as ProjetVoie;
  // Un joueur au travail exemplaire et respecté pense rarement à tout couper.
  if (voie === 'famille' && j.attributs.ethique >= 85 && j.attributs.leadership >= 80) voie = 'assistant';
  const certitude: ProjetApres['certitude'] = j.age < 26 && !VOIES_CONNUES[j.id] ? 'vague' : j.age <= 30 ? 'penche' : 'decide';
  // Ceux qui quittent le basket n'ont pas tous le même projet de vie.
  const autre = HORS_BASKET[Math.floor(u('projet-vie') * HORS_BASKET.length)];
  const t = voie === 'famille' ? autre : TEXTES[voie];
  const texte =
    certitude === 'vague'
      ? u('projet-idee') < 0.55
        ? 'Pas encore d’idée précise'
        : `Pas encore d’idée précise (${t.tendance})`
      : certitude === 'penche'
        ? t.penche
        : t.decide;
  return { voie, certitude, texte };
}

/**
 * Début de saison : les stars en fin de parcours annoncent parfois leur tournée d'adieu (news), et tes joueurs qui
 * pensent raccrocher à la fin de la saison te le disent (message).
 */
export function annoncesDebutSaison(ligue: Ligue): void {
  const saison = ligue.saison;
  const liste = ((ligue.dernieresSaisons ??= {})[saison] ??= []);
  for (const k of Object.keys(ligue.dernieresSaisons)) if (Number(k) < saison - 1) delete ligue.dernieresSaisons[Number(k)];
  for (const j of Object.values(ligue.joueurs)) {
    if (j.equipeId === AGENT_LIBRE || j.age < 31) continue;
    const projet = retraiteEnvisagee(ligue, j);
    if (projet.statut !== 'finSaison') continue;
    const c = resumeCarriere(ligue, j);
    const star = c.allStar >= 3 || c.titres >= 2 || j.general >= 82;
    if (star && !liste.includes(j.id) && (bruitStable(j.id + saison, 'adieu') + 1) / 2 < 0.65) {
      liste.push(j.id);
      const e = ligue.equipes.find((x) => x.id === j.equipeId);
      publier(ligue, {
        type: 'article',
        titre: `${j.nom} annonce que ce sera sa dernière saison`,
        texte: `À ${j.age} ans, après ${c.texte}, ${j.nom} entame sa tournée d’adieu.`,
        corps: [
          `${j.nom} l’a annoncé avant le coup d’envoi : la saison qui commence sera sa dernière.`,
          `Son parcours : ${c.texte}.`,
          e ? `Il la jouera sous le maillot des ${e.ville} ${e.nom}.` : '',
          'Dans chaque salle, le public devrait lui réserver une ovation : c’est le début de sa tournée d’adieu.',
        ].filter(Boolean),
        equipes: e ? [e.id] : [],
        joueurs: [j.id],
        importance: 3,
      });
    }
    if (j.equipeId === ligue.equipeJoueur) {
      const adieu = liste.includes(j.id);
      notifier(ligue, {
        cat: 'vestiaire',
        titre: adieu ? `${j.nom} : sa dernière saison` : `${j.nom} envisage sa retraite`,
        texte: adieu
          ? `${j.nom} t’a prévenu : il prendra sa retraite à la fin de la saison. Profite de son expérience et prépare la suite.`
          : `${j.nom} (${j.age} ans) pense arrêter à la fin de la saison. Rien n’est décidé : sa saison et son contrat peuvent le faire changer d’avis.`,
        joueurId: j.id,
        page: 'joueur',
        pageId: j.id,
      });
    }
  }
}
