import { LIGUE } from './marque';
// Les prospects de la draft dans les médias : cote médiatique (le « buzz »), portraits, interviews, unes de
// magazine, mock drafts et grosses montées au big board. Les plus chauds sont suivis de près toute la saison.

import { publier, saisonCalendrier, type Actu } from './actualites';
import { MEDIAS } from './recompenses';
import { ATTRIBUTS } from './notes';
import { Aleatoire, hacher } from './rng';
import { comparaisonProspect, MEDIA_DRAFT, statsProspect, type ClasseDraft, type Prospect } from './draft';
import type { Ligue } from './saison';

/** Journaliste maison de Draft Insider. */
export const EXPERT_DRAFT = 'Sam Kessler';

const v1 = (x: number) => x.toFixed(1).replace('.', ',');
const choisir = <T>(rng: Aleatoire, l: T[]): T => l[Math.floor(rng.suivant() * l.length)];
const nomEq = (ligue: Ligue, id: string) => ligue.equipes.find((e) => e.id === id)?.nom ?? id;
const ORIGINE_TXT: Record<Prospect['origine'], string> = {
  college: 'à l’université',
  international: 'en Europe',
  prepa: 'au lycée',
};

/** Articles d'une saison qui parlent de ce prospect. */
export function articlesProspect(ligue: Ligue, id: string): Actu[] {
  return (ligue.actualites ?? []).filter((a) => a.joueurs.includes(id)).sort((a, b) => b.saison - a.saison || b.jour - a.jour);
}

/** Les rangs successifs du prospect au big board (un par semaine), le plus ancien d'abord. */
export function rangsProspect(c: ClasseDraft, id: string): number[] {
  return c.historique?.[id] ?? [];
}

/**
 * Cote médiatique (0-100) : son rang au big board, sa dynamique sur un mois, ses stats et le nombre
 * d'articles qui lui ont été consacrés. Le n°1 annoncé d'une classe est toujours très suivi.
 */
export function buzzProspect(ligue: Ligue, c: ClasseDraft, p: Prospect): number {
  const base = 100 * Math.exp(-(p.rangExperts - 1) / 7);
  const h = rangsProspect(c, p.joueur.id);
  const ilYaUnMois = h.length >= 5 ? h[h.length - 5] : h[0];
  const dynamique = ilYaUnMois ? Math.max(-15, Math.min(20, (ilYaUnMois - p.rangExperts) * 2)) : 0;
  const st = statsProspect(ligue, p);
  const stats = st.mj >= 5 ? Math.max(0, st.pts - 16) * 1.2 : 0;
  const articles = Math.min(25, articlesProspect(ligue, p.joueur.id).filter((a) => a.saison === ligue.saison).length * 5);
  return Math.round(Math.max(0, Math.min(100, base * 0.8 + dynamique + stats + articles)));
}

export function niveauBuzz(b: number): string {
  return b >= 80 ? '🔥🔥🔥 Phénomène médiatique' : b >= 55 ? '🔥🔥 Très suivi' : b >= 30 ? '🔥 En vue' : 'Discret';
}

/** Forces et faiblesses repérées par les scouts (les attributs extrêmes, sans les chiffres). */
export function forcesFaiblesses(p: Prospect): {
  forces: string[];
  faiblesses: string[];
} {
  const tri = ATTRIBUTS.map((a) => ({
    nom: a.nom,
    v: p.joueur.attributs[a.cle] ?? 0,
  })).sort((a, b) => b.v - a.v);
  return {
    forces: tri.slice(0, 3).map((x) => x.nom),
    faiblesses: tri
      .slice(-3)
      .reverse()
      .map((x) => x.nom),
  };
}

function identite(p: Prospect): string {
  const j = p.joueur;
  return `${j.age} ans, ${(j.taille / 100).toFixed(2).replace('.', ',')} m, ${j.poste}, ${j.formation ?? 'sans club'}`;
}

function ligneStats(ligue: Ligue, p: Prospect): string {
  const s = statsProspect(ligue, p);
  return s.mj
    ? `${v1(s.pts)} points, ${v1(s.reb)} rebonds et ${v1(s.ast)} passes en ${s.mj} matchs ${ORIGINE_TXT[p.origine]}`
    : `pas encore de match officiel cette saison`;
}

/** Ordre projeté de la draft : les pires bilans du moment (sans la loterie). */
function ordreProjete(ligue: Ligue): string[] {
  const b: Record<string, { v: number; n: number }> = {};
  for (const e of ligue.equipes) b[e.id] = { v: 0, n: 0 };
  for (const r of Object.values(ligue.resultats)) {
    if (r.phase !== 'saison') continue;
    const domGagne = r.scoreDom > r.scoreExt;
    if (b[r.domicile]) {
      b[r.domicile].n++;
      if (domGagne) b[r.domicile].v++;
    }
    if (b[r.exterieur]) {
      b[r.exterieur].n++;
      if (!domGagne) b[r.exterieur].v++;
    }
  }
  return Object.entries(b)
    .sort((x, y) => x[1].v / Math.max(1, x[1].n) - y[1].v / Math.max(1, y[1].n))
    .map(([id]) => id);
}

function dejaCouvert(ligue: Ligue, id: string, debut: string, jours: number): boolean {
  return (ligue.actualites ?? []).some(
    (a) => a.saison === saisonCalendrier(ligue) && a.joueurs.includes(id) && a.titre.startsWith(debut) && ligue.jour - a.jour < jours,
  );
}

function portrait(ligue: Ligue, rng: Aleatoire, c: ClasseDraft, p: Prospect) {
  const j = p.joueur;
  const media = choisir(rng, MEDIAS);
  const { forces, faiblesses } = forcesFaiblesses(p);
  const h = rangsProspect(c, j.id);
  const debut = h[0];
  publier(ligue, {
    type: 'article',
    titre: `Portrait : ${j.nom}, ${choisir(rng, ['le prochain grand nom', 'le prodige que tout le monde attend', 'l’homme de la draft', 'le phénomène de la classe'])}`,
    texte: `${identite(p)}. Annoncé n°${p.rangExperts} au big board de ${MEDIA_DRAFT}, ${j.nom} tourne à ${ligneStats(ligue, p)}.`,
    corps: [
      `Ils sont nombreux, chaque soir, à faire le déplacement pour lui. Scouts, GM, journalistes : ${j.nom} (${identite(p)}) est devenu l’un des visages de la prochaine draft.`,
      `Sur le terrain, ses atouts sautent aux yeux : ${forces.join(', ').toLowerCase()}. Les recruteurs attendent encore des progrès en ${faiblesses.join(', ').toLowerCase()}.`,
      `Ses chiffres cette saison : ${ligneStats(ligue, p)}. Dans les bureaux ${LIGUE}, la comparaison qui revient le plus est celle avec ${comparaisonProspect(ligue, p)}.`,
      debut && debut !== p.rangExperts
        ? `Classé ${debut}e en début de saison, il pointe aujourd’hui au ${p.rangExperts === 1 ? '1er' : `${p.rangExperts}e`} rang. ${debut > p.rangExperts ? 'Une ascension que personne n’avait vue venir.' : 'Une légère baisse, mais son plafond reste intact.'}`
        : `Il n’a jamais quitté les premières places du big board depuis le début de la saison.`,
      `« ${choisir(rng, ['Il a quelque chose que tu ne peux pas enseigner', 'On n’en voit pas un comme lui tous les ans', 'Son éthique de travail est au niveau de son talent', 'Il joue déjà comme un pro'])} », confie un recruteur de la conférence ${choisir(rng, ['Est', 'Ouest'])}.`,
    ],
    equipes: [],
    joueurs: [j.id],
    importance: 2,
    media: media.media,
    auteur: media.journaliste,
  });
}

function interview(ligue: Ligue, rng: Aleatoire, p: Prospect) {
  const j = p.joueur;
  const media = choisir(rng, MEDIAS);
  const modele = comparaisonProspect(ligue, p);
  const { forces, faiblesses } = forcesFaiblesses(p);
  const n1 = p.rangExperts === 1;
  const q = (question: string, reponse: string) => [`— ${question}`, `« ${reponse} »`];
  const reponses = [
    q(
      n1 ? 'Tout le monde t’annonce n°1. Ça te pèse ?' : `Tu es annoncé dans le top ${Math.max(3, p.rangExperts)}. Tu y penses ?`,
      choisir(rng, [
        'Honnêtement, j’essaie de ne pas lire ce qu’on dit. Je me concentre sur le prochain match.',
        'C’est flatteur, mais un classement ne fait pas une carrière. Le travail, si.',
        'Ma famille m’en parle tous les jours (rires). Moi, je veux juste gagner.',
      ]),
    ),
    q(
      `Un joueur ${LIGUE} qui t’inspire ?`,
      modele !== '—'
        ? `Je regarde beaucoup ${modele}. On me compare souvent à lui, il y a des choses dans son jeu que j’essaie de copier.`
        : 'Je regarde tout le monde, j’essaie de prendre un peu chez chacun.',
    ),
    q('Ton point fort ?', `${forces[0]}. Mais je pense que les gens vont découvrir d’autres choses chez moi.`),
    q('Et ce que tu dois travailler ?', `${faiblesses[0]}, clairement. Je bosse dessus tous les matins avec les coachs.`),
    q(
      'Une équipe de rêve ?',
      choisir(rng, [
        'N’importe laquelle qui me donnera ma chance. Je veux juste être sur le terrain.',
        'Une équipe qui joue vite et qui fait confiance aux jeunes.',
        'Je ne choisis pas, c’est la draft qui choisit. Je serai prêt.',
      ]),
    ),
  ];
  publier(ligue, {
    type: 'article',
    titre: `Interview : ${j.nom} — « ${choisir(rng, ['Je serai prêt le jour J', 'Je veux marquer la ligue', 'Un classement ne fait pas une carrière', 'Je ne pense qu’à gagner'])} »`,
    texte: `Le prospect de ${j.formation ?? 'la classe'} (n°${p.rangExperts} au big board) se livre avant la draft : sa saison, ses modèles, ses rêves.`,
    corps: [`${j.nom} (${identite(p)}) a reçu ${media.media} après un entraînement. Il en est à ${ligneStats(ligue, p)}.`, ...reponses.flat()],
    equipes: [],
    joueurs: [j.id],
    importance: 2,
    media: media.media,
    auteur: media.journaliste,
  });
}

function couverture(ligue: Ligue, rng: Aleatoire, p: Prospect) {
  const j = p.joueur;
  const media = choisir(rng, MEDIAS);
  publier(ligue, {
    type: 'article',
    titre: `Une : ${j.nom} en couverture du magazine de ${media.media}`,
    texte: `« ${choisir(rng, ['L’élu', 'Le futur', 'Prêt pour la grande ligue', 'La nouvelle vague'])} » : le prospect le plus attendu de la draft fait la une. Il tourne à ${ligneStats(ligue, p)}.`,
    corps: [
      `Séance photo, reportage dans sa ville natale, entretien avec ses proches : ${media.media} consacre son numéro du mois à ${j.nom} (${identite(p)}).`,
      `Ses anciens coachs racontent un gamin « obsédé par la salle ». Ses coéquipiers, un leader qui ne se prend pas au sérieux.`,
      `Les audiences de ses matchs ont explosé cette saison, et les équipes en bas du classement suivent chacune de ses sorties.`,
    ],
    equipes: [],
    joueurs: [j.id],
    importance: 3,
    media: media.media,
    auteur: media.journaliste,
  });
}

function mockDraft(ligue: Ligue, c: ClasseDraft) {
  const ordre = ordreProjete(ligue).slice(0, 5);
  const top = [...c.prospects].sort((a, b) => a.rangExperts - b.rangExperts).slice(0, 5);
  if (ordre.length < 5 || top.length < 5) return;
  publier(ligue, {
    type: 'article',
    titre: `Mock draft ${MEDIA_DRAFT} : ${top[0].joueur.nom} au n°1 chez les ${nomEq(ligue, ordre[0])}`,
    texte: top.map((p, i) => `${i + 1}. ${nomEq(ligue, ordre[i])} : ${p.joueur.nom}`).join(' · '),
    corps: [
      `L’ordre suit les bilans du moment, avant la loterie : tout peut encore changer, au classement comme au big board.`,
      ...top.map(
        (p, i) =>
          `${i + 1}. ${nomEq(ligue, ordre[i])} — ${p.joueur.nom} (${p.joueur.poste}, ${p.joueur.formation ?? '—'}). ${ligneStats(ligue, p)}. Rappelle ${comparaisonProspect(ligue, p)}.`,
      ),
    ],
    equipes: ordre,
    joueurs: top.map((p) => p.joueur.id),
    importance: 2,
    media: MEDIA_DRAFT,
    auteur: EXPERT_DRAFT,
  });
}

function montee(ligue: Ligue, c: ClasseDraft): boolean {
  const gains = c.prospects
    .filter((p) => p.rangExperts <= 30 && c.rangPrecedent[p.joueur.id])
    .map((p) => ({ p, g: c.rangPrecedent[p.joueur.id] - p.rangExperts }))
    .sort((a, b) => b.g - a.g);
  const x = gains[0];
  if (!x || x.g < 8) return false;
  publier(ligue, {
    type: 'article',
    titre: `Big board : ${x.p.joueur.nom} grimpe de ${x.g} places`,
    texte: `${MEDIA_DRAFT} le classe désormais ${x.p.rangExperts}e de la classe. Il tourne à ${ligneStats(ligue, x.p)}.`,
    equipes: [],
    joueurs: [x.p.joueur.id],
    importance: 1,
    media: MEDIA_DRAFT,
    auteur: EXPERT_DRAFT,
  });
  return true;
}

/** Appelée à chaque mise à jour hebdomadaire du big board : un sujet sur les prospects, parfois deux. */
export function actusProspects(ligue: Ligue, c: ClasseDraft): void {
  const semaine = Math.floor(ligue.jour / 7);
  if (semaine < 2) return; // il faut que les saisons universitaires aient commencé
  const rng = new Aleatoire((hacher(`prospects-${ligue.saison}-${ligue.jour}`) ^ ligue.graine) >>> 0);
  const tries = [...c.prospects].sort((a, b) => a.rangExperts - b.rangExperts);
  // On parle des prospects de temps en temps seulement : une mock draft toutes les 6 semaines, une grosse
  // montée de temps en temps, et un portrait ou une interview environ une fois par mois.
  if (semaine % 6 === 0) mockDraft(ligue, c);
  else if (rng.chance(0.3)) montee(ligue, c);
  if (!rng.chance(0.22)) return;
  // La une : le n°1, une fois vers le milieu de saison (deux fois pour un phénomène).
  const n1 = tries[0];
  const unes = (ligue.actualites ?? []).filter(
    (a) => a.saison === saisonCalendrier(ligue) && a.titre.startsWith('Une : ') && a.joueurs.includes(n1.joueur.id),
  ).length;
  if (semaine >= 8 && (unes === 0 || (unes === 1 && buzzProspect(ligue, c, n1) >= 90 && !dejaCouvert(ligue, n1.joueur.id, 'Une : ', 60))) && rng.chance(0.5)) {
    couverture(ligue, rng, n1);
    return;
  }
  // Les plus chauds sont tirés selon leur cote : les 2-3 premiers reviennent souvent.
  const candidats = tries.slice(0, 10).map((p) => ({ p, b: buzzProspect(ligue, c, p) }));
  const total = candidats.reduce((s, x) => s + x.b + 5, 0);
  let t = rng.suivant() * total;
  const elu = candidats.find((x) => (t -= x.b + 5) <= 0)?.p ?? candidats[0].p;
  if (!dejaCouvert(ligue, elu.joueur.id, 'Portrait', 90) && rng.chance(0.5)) portrait(ligue, rng, c, elu);
  else if (!dejaCouvert(ligue, elu.joueur.id, 'Interview', 90)) interview(ligue, rng, elu);
}
