import { LIGUE } from './marque';
// Conférences de presse : début de saison, avant et après les gros matchs, arrivée d'une recrue.
// Chaque question propose quatre tons de réponse. Le ton agit sur le moral du groupe ou d'un joueur,
// sur ta popularité auprès des fans et des médias, et parfois sur la confiance du proprio.
// Un pronostic fanfaron engage ta parole : il se paie si le match est perdu.

import { classementLigue } from './classement';
import { MEDIAS } from './recompenses';
import { publier } from './actualites';
import { hacher } from './rng';
import { enVacances } from './vieperso';
import { libelleObjectif } from './proprio';
import type { Ligue, Serie } from './saison';
import type { Joueur, ResultatMatch } from './types';

export type Ton = 'confiant' | 'prudent' | 'combatif' | 'esquive';

export const LIBELLE_TON: Record<Ton, string> = {
  confiant: 'Confiant',
  prudent: 'Prudent',
  combatif: 'Combatif',
  esquive: 'Esquiver',
};

export type ContextePresse = 'debutSaison' | 'avantMatch' | 'apresMatch' | 'recrue';

export interface EffetPresse {
  /** moral de tout l'effectif */
  moralEquipe?: number;
  /** moral du joueur visé par la question */
  moralJoueur?: number;
  /** moral de l'adversaire (une pique le motive) */
  moralAdversaire?: number;
  popularite?: number;
  /** confiance du proprio */
  confiance?: number;
  /** la réponse engage un pronostic sur le match */
  pari?: boolean;
}

export interface ReponsePresse {
  ton: Ton;
  texte: string;
  effet: EffetPresse;
}

export interface QuestionPresse {
  media: string;
  journaliste: string;
  texte: string;
  joueurId?: string;
  reponses: ReponsePresse[];
  choix?: Ton;
}

export interface ConferencePresse {
  id: string;
  saison: number;
  jour: number;
  /** dernier jour pour répondre : au-delà, ton assistant y va à ta place */
  expire: number;
  contexte: ContextePresse;
  titre: string;
  matchId?: string;
  adversaire?: string;
  questions: QuestionPresse[];
}

export interface BilanConference {
  id: string;
  saison: number;
  jour: number;
  contexte: ContextePresse;
  titre: string;
  ignoree: boolean;
  /** réponses données (ton + texte) */
  reponses: { question: string; ton: Ton; texte: string }[];
  effet: EffetPresse;
}

export interface EtatPresse {
  enAttente: ConferencePresse[];
  historique: BilanConference[];
  /** pronostics en cours : matchId → ton */
  paris: Record<string, Ton>;
  /** gros matchs repérés (une conférence d'après-match suivra) */
  grosMatchs: string[];
  /** jour de la dernière conférence d'avant-match en saison régulière */
  dernierAvantMatch?: number;
  /** qui y va par défaut (absent : toi) */
  reglages?: Partial<Record<ContexteReglable, 'moi' | 'assistant'>>;
  /** matchs où tu as décidé d'aller toi-même malgré le réglage */
  jeVais?: string[];
}

export type ContexteReglable = 'avantMatch' | 'apresMatch' | 'recrue';
export const LIBELLE_CONTEXTE: Record<ContexteReglable, string> = {
  avantMatch: 'Avant les gros matchs',
  apresMatch: 'Après les gros matchs',
  recrue: 'Présentation des recrues',
};

export function changerReglagePresse(ligue: Ligue, contexte: ContexteReglable, qui: 'moi' | 'assistant'): void {
  const p = etatPresse(ligue);
  p.reglages = { ...p.reglages, [contexte]: qui };
}

/** Pour un match précis, tu y vas toi-même (ou tu laisses ton assistant). */
export function basculerJeVais(ligue: Ligue, matchId: string): void {
  const p = etatPresse(ligue);
  const l = p.jeVais ?? [];
  p.jeVais = l.includes(matchId) ? l.filter((x) => x !== matchId) : [...l, matchId].slice(-40);
}

export function jeVaisAuMatch(ligue: Ligue, matchId: string): boolean {
  return !!ligue.presse?.jeVais?.includes(matchId);
}

export function etatPresse(ligue: Ligue): EtatPresse {
  return (ligue.presse ??= { enAttente: [], historique: [], paris: {}, grosMatchs: [] });
}

const nomEq = (ligue: Ligue, id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;

function journaliste(ligue: Ligue, graine: string) {
  const m = MEDIAS[hacher(graine + ligue.saison) % MEDIAS.length];
  return { media: m.media, journaliste: m.journaliste };
}

function effectifMoi(ligue: Ligue): Joueur[] {
  return Object.values(ligue.joueurs).filter((j) => j.equipeId === ligue.equipeJoueur);
}

function star(ligue: Ligue, equipe: string): Joueur | undefined {
  return Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === equipe && !j.gLeague)
    .sort((a, b) => b.general - a.general)[0];
}

/** Rang prévu (prévisions des médias) ou réel de ton équipe sur l'ensemble de la ligue. */
export function rangEquipe(ligue: Ligue, equipe: string): number {
  const res = Object.values(ligue.resultats).filter((r) => r.phase === 'saison');
  if (res.length >= ligue.equipes.length * 5) return classementLigue(ligue.equipes, res).findIndex((l) => l.equipeId === equipe) + 1;
  const prev = ligue.previsions.find((p) => p.saison === ligue.saison);
  if (!prev) return Math.ceil(ligue.equipes.length / 2);
  const toutes = [...prev.classements.Est, ...prev.classements.Ouest].sort((a, b) => b.victoires - a.victoires);
  const i = toutes.findIndex((l) => l.equipeId === equipe);
  return i >= 0 ? i + 1 : Math.ceil(ligue.equipes.length / 2);
}

function q(ligue: Ligue, graine: string, texte: string, reponses: ReponsePresse[], joueurId?: string): QuestionPresse {
  return { ...journaliste(ligue, graine), texte, reponses, ...(joueurId ? { joueurId } : {}) };
}

// ---------------------------------------------------------------------------
// Création des conférences

/** Recrues importantes de ton équipe (note ≥ 78) arrivées depuis l'indice donné des transactions. */
function recruesDepuis(ligue: Ligue, depuis: number): Joueur[] {
  const moi = ligue.equipeJoueur;
  const ids = new Set(
    ligue.transactions
      .slice(depuis)
      .filter((t) => (t.type === 'trade' || t.type === 'signature') && t.equipeId === moi)
      .map((t) => t.joueurId),
  );
  return [...ids].map((id) => ligue.joueurs[id]).filter((j) => j && j.equipeId === moi && j.general >= 78);
}

function ajouter(ligue: Ligue, c: ConferencePresse) {
  const p = etatPresse(ligue);
  p.enAttente = p.enAttente.filter((x) => x.contexte !== c.contexte);
  // Réglage « mon assistant » : il y va directement, sans conséquence, sauf pour les matchs que tu as choisis.
  const qui = c.contexte === 'debutSaison' ? 'moi' : p.reglages?.[c.contexte];
  if (qui === 'assistant' && !(c.matchId && p.jeVais?.includes(c.matchId))) {
    terminer(ligue, c, true, true, true);
    return;
  }
  p.enAttente.push(c);
}

/** Conférence de rentrée : objectifs, la star, la recrue de l'été ou la pression du proprio. */
export function conferenceDebutSaison(ligue: Ligue): void {
  const moi = ligue.equipeJoueur;
  const rang = rangEquipe(ligue, moi);
  const n = ligue.equipes.length;
  const favori = rang <= 6;
  const faible = rang > n - 8;
  const g = `rentree-${moi}`;
  const questions: QuestionPresse[] = [
    q(
      ligue,
      g + 1,
      favori
        ? 'Les médias vous voient parmi les favoris. Le titre est-il l’objectif ?'
        : faible
          ? 'Personne ne vous attend cette saison. Quel est l’objectif réel ?'
          : 'Quel est votre objectif cette saison ?',
      [
        {
          ton: 'confiant',
          texte: favori ? 'Oui. On joue pour le titre, rien d’autre.' : 'On vise les playoffs, et on y sera.',
          effet: { moralEquipe: 3, popularite: faible ? -1 : 2 },
        },
        { ton: 'prudent', texte: 'On avance match après match. Le classement, on en parlera en avril.', effet: { moralEquipe: 1 } },
        {
          ton: 'combatif',
          texte: 'Les pronostics nous sous-estiment. On va leur prouver qu’ils ont tort.',
          effet: { moralEquipe: 4, popularite: favori ? 0 : 2 },
        },
        { ton: 'esquive', texte: 'Je ne fais pas de pronostic.', effet: { popularite: -1 } },
      ],
    ),
  ];
  const debutEte = ligue.transactions.findIndex((t) => t.saison >= ligue.saison);
  const recrue = recruesDepuis(ligue, debutEte < 0 ? ligue.transactions.length : debutEte)[0];
  if (recrue)
    questions.push(
      q(
        ligue,
        g + 2,
        `Qu’attendez-vous de ${recrue.nom}, la recrue phare de l’été ?`,
        [
          { ton: 'confiant', texte: `${recrue.nom} va nous faire passer un cap, j’en suis convaincu.`, effet: { moralJoueur: 6, popularite: 1 } },
          { ton: 'prudent', texte: 'Il faut lui laisser le temps de trouver ses repères.', effet: { moralJoueur: 4 } },
          {
            ton: 'combatif',
            texte: 'Il n’est pas venu pour faire de la figuration. Il est venu pour gagner.',
            effet: { moralJoueur: 3, moralEquipe: 2, popularite: 1 },
          },
          { ton: 'esquive', texte: 'On verra sur le terrain.', effet: { moralJoueur: -2 } },
        ],
        recrue.id,
      ),
    );
  const s = star(ligue, moi);
  if (s && s.id !== recrue?.id)
    questions.push(
      q(
        ligue,
        g + 3,
        s.general >= 85 ? `${s.nom} peut-il être MVP cette saison ?` : `${s.nom} est-il prêt à porter l’équipe ?`,
        [
          { ton: 'confiant', texte: `Sans hésiter. ${s.nom} a tout pour réaliser une saison énorme.`, effet: { moralJoueur: 6, moralEquipe: -1 } },
          {
            ton: 'prudent',
            texte: 'Ce qui compte, c’est le collectif. Les distinctions individuelles viendront avec les victoires.',
            effet: { moralJoueur: 1, moralEquipe: 1 },
          },
          {
            ton: 'combatif',
            texte: `Pour moi, c’est l’un des meilleurs joueurs de la ligue, point.`,
            effet: { moralJoueur: 8, moralEquipe: -2, popularite: 1 },
          },
          { ton: 'esquive', texte: 'Je ne vais pas parler d’un joueur en particulier.', effet: { moralJoueur: -3 } },
        ],
        s.id,
      ),
    );
  if (ligue.proprio)
    questions.push(
      q(
        ligue,
        g + 4,
        `Votre proprio attend « ${libelleObjectif(ligue.proprio)
          .replace(/\s*\(.*\)/, '')
          .toLowerCase()} ». Ressentez-vous la pression ?`,
        [
          { ton: 'confiant', texte: 'Cet objectif est à notre portée. Je m’engage à l’atteindre.', effet: { confiance: 3, popularite: 1, moralEquipe: 1 } },
          { ton: 'prudent', texte: 'Nous en avons parlé ensemble, nous sommes alignés.', effet: { confiance: 1 } },
          { ton: 'combatif', texte: 'La pression, c’est un privilège. On la veut.', effet: { moralEquipe: 2, popularite: 1 } },
          { ton: 'esquive', texte: 'Ce qui se dit avec le proprio reste entre nous.', effet: { confiance: -2 } },
        ],
      ),
    );
  ajouter(ligue, {
    id: `debut-${ligue.saison}`,
    saison: ligue.saison,
    jour: ligue.jour,
    expire: ligue.jour + 7,
    contexte: 'debutSaison',
    titre: 'Conférence de presse de début de saison',
    questions: questions.slice(0, 3),
  });
}

function conferenceRecrue(ligue: Ligue, r: Joueur) {
  const g = `recrue-${r.id}`;
  ajouter(ligue, {
    id: `recrue-${ligue.saison}-${r.id}`,
    saison: ligue.saison,
    jour: ligue.jour,
    expire: ligue.jour + 3,
    contexte: 'recrue',
    titre: `Présentation de ${r.nom}`,
    questions: [
      q(
        ligue,
        g + 1,
        `Pourquoi avoir fait venir ${r.nom} ?`,
        [
          {
            ton: 'confiant',
            texte: `C’est exactement le profil qu’il nous manquait. Il va nous faire passer un cap.`,
            effet: { moralJoueur: 6, popularite: 2 },
          },
          { ton: 'prudent', texte: 'C’est un bon joueur qui va apporter de la profondeur. On verra comment il s’intègre.', effet: { moralJoueur: 3 } },
          { ton: 'combatif', texte: 'On veut gagner maintenant. Ce recrutement le prouve.', effet: { moralEquipe: 3, popularite: 1, confiance: 1 } },
          { ton: 'esquive', texte: 'Je laisse le terrain parler.', effet: { moralJoueur: -2 } },
        ],
        r.id,
      ),
      q(ligue, g + 2, 'Le vestiaire est-il prêt à l’accueillir ?', [
        { ton: 'confiant', texte: 'Le groupe l’a accueilli à bras ouverts.', effet: { moralEquipe: 2 } },
        { ton: 'prudent', texte: 'Chacun devra trouver sa place, c’est normal.', effet: { moralEquipe: 1 } },
        { ton: 'combatif', texte: 'Ceux qui ne sont pas contents peuvent venir me voir.', effet: { moralEquipe: -3, popularite: 1 } },
        { ton: 'esquive', texte: 'Le vestiaire, c’est privé.', effet: {} },
      ]),
    ],
  });
}

/** Un « gros match » : playoffs (match 1 ou match couperet) ou choc entre équipes du haut de tableau. */
function grosMatch(ligue: Ligue, m: { id: string; phase: string; domicile: string; exterieur: string; serieId?: string }): string | null {
  const moi = ligue.equipeJoueur;
  if (m.phase === 'playoffs') {
    const s = ligue.series.find((x) => x.id === m.serieId);
    if (!s) return null;
    if (s.vHaut + s.vBas === 0) return s.tour === 4 ? `Match 1 des Finales ${LIGUE}` : `Match 1 de la série`;
    const k = (s.aGagner ?? 4) - 1;
    if (s.vHaut === k || s.vBas === k) return s.vHaut === k && s.vBas === k ? `Match ${2 * k + 1} décisif` : 'Match couperet';
    return null;
  }
  if (m.phase === 'playin') return 'Match de play-in';
  const p = etatPresse(ligue);
  if (p.dernierAvantMatch !== undefined && ligue.jour - p.dernierAvantMatch < 12) return null;
  const res = Object.values(ligue.resultats).filter((r) => r.phase === 'saison');
  if (res.length < ligue.equipes.length * 6) return null;
  const cl = classementLigue(ligue.equipes, res);
  const rang = (id: string) => cl.findIndex((l) => l.equipeId === id) + 1;
  const adv = m.domicile === moi ? m.exterieur : m.domicile;
  if (rang(adv) <= 4 && rang(moi) <= 10) return 'Choc au sommet';
  return null;
}

function conferenceAvantMatch(ligue: Ligue, m: { id: string; domicile: string; exterieur: string }, enjeu: string) {
  const moi = ligue.equipeJoueur;
  const adv = m.domicile === moi ? m.exterieur : m.domicile;
  const sa = star(ligue, adv);
  const g = `avant-${m.id}`;
  const questions: QuestionPresse[] = [
    q(ligue, g + 1, `${enjeu} face aux ${nomEq(ligue, adv)} : quel est votre pronostic ?`, [
      { ton: 'confiant', texte: 'On va gagner ce match. Mes joueurs sont prêts.', effet: { moralEquipe: 2, pari: true } },
      { ton: 'prudent', texte: 'C’est une grosse équipe. Il faudra un match plein pour l’emporter.', effet: {} },
      { ton: 'combatif', texte: `On va leur montrer qui commande ici.`, effet: { moralEquipe: 3, moralAdversaire: 4, pari: true } },
      { ton: 'esquive', texte: 'Pas de pronostic. On se concentre sur nous.', effet: { popularite: -1 } },
    ]),
  ];
  if (sa)
    questions.push(
      q(ligue, g + 2, `Comment comptez-vous arrêter ${sa.nom} ?`, [
        { ton: 'confiant', texte: 'On a préparé un plan précis. Il va passer une soirée difficile.', effet: { moralEquipe: 1 } },
        { ton: 'prudent', texte: `${sa.nom} est un immense joueur. Il faudra défendre à cinq.`, effet: {} },
        { ton: 'combatif', texte: 'Il n’est pas imbattable. On l’a déjà vu en difficulté.', effet: { moralEquipe: 2, moralAdversaire: 3, popularite: 1 } },
        { ton: 'esquive', texte: 'Je ne parle pas des joueurs adverses.', effet: { popularite: -1 } },
      ]),
    );
  ajouter(ligue, {
    id: `avant-${m.id}`,
    saison: ligue.saison,
    jour: ligue.jour,
    expire: ligue.jour,
    contexte: 'avantMatch',
    titre: `Avant-match : ${enjeu.toLowerCase()} contre les ${nomEq(ligue, adv)}`,
    matchId: m.id,
    adversaire: adv,
    questions,
  });
}

function conferenceApresMatch(ligue: Ligue, r: ResultatMatch, serie?: Serie) {
  const moi = ligue.equipeJoueur;
  const dom = r.domicile === moi;
  const adv = dom ? r.exterieur : r.domicile;
  const pour = dom ? r.scoreDom : r.scoreExt;
  const contre = dom ? r.scoreExt : r.scoreDom;
  const victoire = pour > contre;
  const g = `apres-${r.id}`;
  const mesLignes = r.box.filter((l) => l.equipeId === moi);
  const top = [...mesLignes].sort((a, b) => b.pts - a.pts)[0];
  const flop = [...mesLignes]
    .filter((l) => ligue.joueurs[l.joueurId] && l.sec > 900)
    .sort((a, b) => a.pts - ligue.joueurs[a.joueurId].reference.pts - (b.pts - ligue.joueurs[b.joueurId].reference.pts))[0];
  const elimine = serie?.vainqueur && serie.vainqueur !== moi;
  const qualifie = serie?.vainqueur === moi;
  const questions: QuestionPresse[] = [];
  if (elimine)
    questions.push(
      q(ligue, g + 1, 'Votre saison s’arrête ici. Quel bilan en tirez-vous ?', [
        { ton: 'confiant', texte: 'On a grandi cette saison. On reviendra plus forts.', effet: { confiance: 1, moralEquipe: 2 } },
        { ton: 'prudent', texte: 'Je ferai le bilan à froid avec le staff et le proprio.', effet: { confiance: 1 } },
        { ton: 'combatif', texte: 'On méritait mieux. Ce groupe a du caractère.', effet: { moralEquipe: 3, popularite: 1 } },
        { ton: 'esquive', texte: 'Je n’ai rien à ajouter ce soir.', effet: { popularite: -2 } },
      ]),
    );
  else if (victoire)
    questions.push(
      q(ligue, g + 1, qualifie ? 'Vous êtes qualifiés pour le tour suivant. Votre réaction ?' : 'Que retenez-vous de cette victoire ?', [
        { ton: 'confiant', texte: 'C’est la preuve qu’on peut battre n’importe qui.', effet: { moralEquipe: 2, popularite: 1 } },
        { ton: 'prudent', texte: 'Rien n’est fait. On savoure ce soir, on travaille dès demain.', effet: { moralEquipe: 1 } },
        { ton: 'combatif', texte: `Les ${nomEq(ligue, adv)} ont eu ce qu’ils méritaient.`, effet: { moralEquipe: 2, popularite: 2, moralAdversaire: 3 } },
        { ton: 'esquive', texte: 'Une victoire, c’est tout.', effet: { popularite: -1 } },
      ]),
    );
  else
    questions.push(
      q(ligue, g + 1, 'Qu’est-ce qui n’a pas fonctionné ce soir ?', [
        { ton: 'confiant', texte: 'Un accident de parcours. On va rebondir très vite.', effet: { moralEquipe: 2 } },
        { ton: 'prudent', texte: 'On va revoir la vidéo et corriger ce qui doit l’être.', effet: { moralEquipe: 1 } },
        { ton: 'combatif', texte: 'L’arbitrage nous a coûté ce match, tout le monde l’a vu.', effet: { moralEquipe: 1, popularite: 1, confiance: -3 } },
        { ton: 'esquive', texte: 'Pas de commentaire.', effet: { popularite: -1 } },
      ]),
    );
  const cible = victoire ? top : flop;
  if (cible && ligue.joueurs[cible.joueurId]) {
    const j = ligue.joueurs[cible.joueurId];
    questions.push(
      victoire
        ? q(
            ligue,
            g + 2,
            `${j.nom} a fini avec ${cible.pts} points. Un mot sur sa performance ?`,
            [
              { ton: 'confiant', texte: `${j.nom} a été énorme. Il est en train de devenir un patron.`, effet: { moralJoueur: 5 } },
              { ton: 'prudent', texte: 'Il a fait son match, comme tous les autres.', effet: { moralJoueur: 1, moralEquipe: 1 } },
              { ton: 'combatif', texte: 'Le meilleur joueur sur le terrain ce soir, et de loin.', effet: { moralJoueur: 7, moralEquipe: -1 } },
              { ton: 'esquive', texte: 'C’est une victoire collective.', effet: {} },
            ],
            j.id,
          )
        : q(
            ligue,
            g + 2,
            `${j.nom} n’a marqué que ${cible.pts} points. Êtes-vous inquiet ?`,
            [
              { ton: 'confiant', texte: `Pas du tout. ${j.nom} va vite retrouver son niveau.`, effet: { moralJoueur: 4 } },
              { ton: 'prudent', texte: 'On en parlera ensemble, en interne.', effet: { moralJoueur: 1 } },
              { ton: 'combatif', texte: 'Il doit faire beaucoup mieux, et il le sait.', effet: { moralJoueur: -6, moralEquipe: 1 } },
              { ton: 'esquive', texte: 'Je ne vais pas accabler un joueur.', effet: { moralJoueur: 1 } },
            ],
            j.id,
          ),
    );
  }
  ajouter(ligue, {
    id: `apres-${r.id}`,
    saison: ligue.saison,
    jour: ligue.jour,
    expire: ligue.jour + 2,
    contexte: 'apresMatch',
    titre: `${elimine ? 'Élimination' : qualifie ? 'Qualification' : victoire ? 'Victoire' : 'Défaite'} ${pour}-${contre} contre les ${nomEq(ligue, adv)} : conférence d’après-match`,
    matchId: r.id,
    adversaire: adv,
    questions,
  });
}

// ---------------------------------------------------------------------------
// Effets

function appliquerMoral(j: Joueur | undefined, delta: number) {
  if (j && delta) j.moral = Math.max(20, Math.min(95, j.moral + delta));
}

export function appliquerEffet(ligue: Ligue, e: EffetPresse, joueurId?: string, adversaire?: string): void {
  if (e.moralEquipe) for (const j of effectifMoi(ligue)) appliquerMoral(j, e.moralEquipe);
  if (e.moralJoueur && joueurId) appliquerMoral(ligue.joueurs[joueurId], e.moralJoueur);
  if (e.moralAdversaire && adversaire) for (const j of Object.values(ligue.joueurs)) if (j.equipeId === adversaire) appliquerMoral(j, e.moralAdversaire);
  if (e.popularite) ligue.coach.popularite = Math.max(0, Math.min(100, ligue.coach.popularite + e.popularite));
  if (e.confiance && ligue.proprio) ligue.proprio.confiance = Math.max(0, Math.min(100, ligue.proprio.confiance + e.confiance));
}

function cumuler(a: EffetPresse, b: EffetPresse): EffetPresse {
  const r: EffetPresse = { ...a };
  for (const k of ['moralEquipe', 'moralJoueur', 'moralAdversaire', 'popularite', 'confiance'] as const) if (b[k]) r[k] = (r[k] ?? 0) + b[k]!;
  if (b.pari) r.pari = true;
  return r;
}

/** Réponds à une question : l'effet est immédiat. Renvoie une erreur éventuelle. */
export function repondre(ligue: Ligue, conferenceId: string, index: number, ton: Ton): string | null {
  const p = etatPresse(ligue);
  const c = p.enAttente.find((x) => x.id === conferenceId);
  if (!c) return 'Cette conférence n’existe plus.';
  const question = c.questions[index];
  if (!question || question.choix) return 'Question déjà traitée.';
  const r = question.reponses.find((x) => x.ton === ton);
  if (!r) return 'Réponse inconnue.';
  question.choix = ton;
  appliquerEffet(ligue, r.effet, question.joueurId, c.adversaire);
  if (r.effet.pari && c.matchId) p.paris[c.matchId] = ton;
  if (c.questions.every((x) => x.choix)) terminer(ligue, c, false);
  return null;
}

function terminer(ligue: Ligue, c: ConferencePresse, ignoree: boolean, deleguee = false, auto = false) {
  const p = etatPresse(ligue);
  p.enAttente = p.enAttente.filter((x) => x.id !== c.id);
  let effet: EffetPresse = {};
  const reponses: BilanConference['reponses'] = [];
  for (const question of c.questions) {
    const r = question.reponses.find((x) => x.ton === question.choix);
    if (!r) continue;
    effet = cumuler(effet, r.effet);
    reponses.push({ question: question.texte, ton: r.ton, texte: r.texte });
  }
  // Ignorer la presse coûte de la popularité, sauf si tu es en vacances (ton assistant y va, c'est normal).
  if (ignoree && !deleguee && !enVacances(ligue)) {
    effet = cumuler(effet, { popularite: -1 });
    appliquerEffet(ligue, { popularite: -1 });
  }
  p.historique.push({ id: c.id, saison: c.saison, jour: c.jour, contexte: c.contexte, titre: c.titre, ignoree, reponses, effet });
  if (p.historique.length > 120) p.historique.splice(0, p.historique.length - 120);
  // La réponse la plus marquante fait le titre.
  const marquante = [...reponses].sort((a, b) => poidsTon(b.ton) - poidsTon(a.ton))[0];
  const coach = ligue.coach.nom;
  if (auto) return; // l'assistant y va comme prévu : pas d'article
  publier(ligue, {
    type: 'presse',
    titre: deleguee
      ? `Conférence de presse : l’assistant de ${coach} répond aux questions`
      : ignoree
        ? `${coach} boude la presse : son assistant répond à sa place`
        : marquante
          ? `${coach} : « ${marquante.texte} »`
          : c.titre,
    texte: deleguee
      ? `${c.titre}. Le coach avait prévenu : pas de vague.`
      : ignoree
        ? `${c.titre}. Les journalistes n’ont pas apprécié.`
        : `${c.titre}. ${reponses.length} question${reponses.length > 1 ? 's' : ''}, ton général : ${LIBELLE_TON[marquante?.ton ?? 'prudent'].toLowerCase()}.`,
    equipes: [ligue.equipeJoueur, ...(c.adversaire ? [c.adversaire] : [])],
    joueurs: c.questions.map((x) => x.joueurId).filter((x): x is string => !!x),
    importance: !deleguee && (c.contexte === 'debutSaison' || marquante?.ton === 'combatif') ? 2 : 1,
  });
}

/** Tu passes ton tour : ton assistant y va à ta place, en prévenant les journalistes (sans conséquence). */
export function deleguerConference(ligue: Ligue, id: string): void {
  const c = ligue.presse?.enAttente.find((x) => x.id === id);
  if (c) terminer(ligue, c, true, true);
}

const poidsTon = (t: Ton) => ({ combatif: 3, confiant: 2, esquive: 1, prudent: 0 })[t];

/** Les conférences auxquelles tu n'as pas répondu à temps sont assurées par ton assistant. */
export function expirerConferences(ligue: Ligue): void {
  if (!ligue.presse) return;
  for (const c of [...ligue.presse.enAttente]) if (c.saison < ligue.saison || ligue.jour >= c.expire) terminer(ligue, c, !c.questions.some((x) => x.choix));
}

/** Après la journée : pronostics tenus ou non, nouvelles conférences à prévoir. */
export function apresJourneePresse(ligue: Ligue, resultats: ResultatMatch[], transactionsAvant: number, jourJoue: number): void {
  const p = etatPresse(ligue);
  const moi = ligue.equipeJoueur;
  for (const r of resultats) {
    if (r.domicile !== moi && r.exterieur !== moi) continue;
    const gagne = (r.domicile === moi) === r.scoreDom > r.scoreExt;
    const ton = p.paris[r.id];
    if (ton) {
      delete p.paris[r.id];
      appliquerEffet(ligue, gagne ? { popularite: ton === 'combatif' ? 3 : 2 } : { popularite: ton === 'combatif' ? -3 : -2, moralEquipe: -2 });
      if (!gagne)
        publier(ligue, {
          type: 'presse',
          jour: jourJoue,
          titre: `${ligue.coach.nom} rattrapé par ses déclarations`,
          texte: `Le coach des ${nomEq(ligue, moi)} avait promis la victoire. Les médias ne l’ont pas oublié.`,
          equipes: [moi],
          joueurs: [],
          importance: 1,
        });
    }
    const serie = r.phase === 'playoffs' ? ligue.series.find((s) => s.matchs.includes(r.id)) : undefined;
    const finSerie = serie?.vainqueur && serie.matchs[serie.matchs.length - 1] === r.id;
    if (p.grosMatchs.includes(r.id) || finSerie) conferenceApresMatch(ligue, r, finSerie ? serie : undefined);
    p.grosMatchs = p.grosMatchs.filter((id) => id !== r.id);
  }
  const recrue = recruesDepuis(ligue, transactionsAvant)[0];
  if (recrue && (ligue.phase === 'saison' || ligue.phase === 'playoffs')) conferenceRecrue(ligue, recrue);
  // Mon match du (nouveau) jour : gros match ?
  const m = ligue.calendrier.find((x) => x.jour === ligue.jour && (x.domicile === moi || x.exterieur === moi) && !ligue.resultats[x.id]);
  if (m) {
    const enjeu = grosMatch(ligue, m);
    if (enjeu) {
      if (m.phase === 'saison') p.dernierAvantMatch = ligue.jour;
      p.grosMatchs.push(m.id);
      conferenceAvantMatch(ligue, m, enjeu);
    }
  }
}
