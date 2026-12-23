import { LIGUE } from './marque';
// Rédaction des grands articles : titre de champion, séries de playoffs, récompenses de fin de saison.
// Chaque article raconte vraiment ce qui s'est passé (parcours, chiffres, adversaires, votes, surprise)
// au lieu de répéter le bilan de l'équipe.

import { INFOS_AWARD, type ResultatAward, type TypeAward } from './awards';
import { classementConference } from './classement';
import { trophees } from './historiqueEquipe';
import { Aleatoire, hacher } from './rng';
import type { Ligue, Serie } from './saison';
import { moyennes } from './stats';

const v1 = (x: number) => x.toFixed(1).replace('.', ',');
const choisir = <T>(rng: Aleatoire, l: T[]): T => l[rng.entier(0, l.length - 1)];
export const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`);

function nomEq(ligue: Ligue, id: string): string {
  return ligue.equipes.find((e) => e.id === id)?.nom ?? id;
}
function villeEq(ligue: Ligue, id: string): string {
  const e = ligue.equipes.find((x) => x.id === id);
  return e ? `${e.ville} ${e.nom}` : id;
}
function nomJoueur(ligue: Ligue, id: string): string {
  return ligue.joueurs[id]?.nom ?? ligue.retraites.find((r) => r.joueurId === id)?.nom ?? id;
}

/** Bilan de saison régulière et rang dans la conférence. */
function bilanSaison(ligue: Ligue, id: string): { v: number; d: number; rang: number; conf: string } {
  const conf = ligue.equipes.find((e) => e.id === id)?.conference ?? 'Est';
  const cl = classementConference(ligue.equipes, Object.values(ligue.resultats), conf);
  const l = cl.find((x) => x.equipeId === id);
  return { v: l?.v ?? 0, d: l?.d ?? 0, rang: l ? cl.indexOf(l) + 1 : 15, conf };
}

/** Rang prédit par les médias avant la saison (dans la conférence). */
function rangPredit(ligue: Ligue, id: string): number | null {
  const prev = ligue.previsions.find((p) => p.saison === ligue.saison);
  const conf = ligue.equipes.find((e) => e.id === id)?.conference;
  if (!prev || !conf) return null;
  const i = prev.classements[conf].findIndex((c) => c.equipeId === id);
  return i >= 0 ? i + 1 : null;
}

/** Moyennes des joueurs d'une équipe sur une série. */
function statsSerie(ligue: Ligue, s: Serie, equipeId: string) {
  const c: Record<string, { n: number; pts: number; reb: number; ast: number }> = {};
  for (const id of s.matchs) {
    const r = ligue.resultats[id];
    if (!r) continue;
    for (const l of r.box) {
      if (l.equipeId !== equipeId || l.sec <= 0) continue;
      const x = (c[l.joueurId] ??= { n: 0, pts: 0, reb: 0, ast: 0 });
      x.n++;
      x.pts += l.pts;
      x.reb += l.oreb + l.dreb;
      x.ast += l.ast;
    }
  }
  return Object.entries(c)
    .map(([id, x]) => ({ id, n: x.n, pts: x.pts / x.n, reb: x.reb / x.n, ast: x.ast / x.n }))
    .sort((a, b) => b.pts - a.pts);
}

const NOM_TOUR: Record<Serie['tour'], string> = { 1: '1er tour', 2: 'demi-finale de conférence', 3: 'finale de conférence', 4: `Finales ${LIGUE}` };

function score(s: Serie): string {
  return `${Math.max(s.vHaut, s.vBas)}-${Math.min(s.vHaut, s.vBas)}`;
}

/** Article du champion : parcours, finale, héros, surprise ou confirmation, place dans l'histoire du club. */
export function corpsChampion(ligue: Ligue, finale: Serie): string[] {
  const rng = new Aleatoire(hacher('champion' + ligue.saison + finale.id));
  const ch = finale.vainqueur!;
  const fin = ch === finale.haut ? finale.bas : finale.haut;
  const b = bilanSaison(ligue, ch);
  const p: string[] = [];
  const predit = rangPredit(ligue, ch);
  const prev = ligue.previsions.find((x) => x.saison === ligue.saison);
  const vg = Math.min(finale.vHaut, finale.vBas);
  const issue =
    vg === 0 ? 'un balayage sans appel' : vg === 3 ? 'une série étouffante allée jusqu’au match 7' : vg === 2 ? 'une série disputée' : 'une série maîtrisée';
  p.push(
    `Les ${villeEq(ligue, ch)} sont champions ${LIGUE} ${ligue.saison - 1}-${String(ligue.saison).slice(2)}. En Finales, ils ont dominé les ${villeEq(ligue, fin)} ${score(finale)}, au terme d’${issue}.`,
  );
  // Parcours en playoffs.
  const parcours = ligue.series
    .filter((s) => s.vainqueur === ch && s.tour < 4)
    .sort((a, b) => a.tour - b.tour)
    .map((s) => `les ${nomEq(ligue, s.vainqueur === s.haut ? s.bas : s.haut)} (${score(s)}, ${NOM_TOUR[s.tour]})`);
  const seed = ligue.seeds[ch];
  p.push(
    `En saison régulière, ils avaient terminé à ${b.v}-${b.d}, ${ordinal(b.rang)} de la conférence ${b.conf}.${parcours.length ? ` Leur route vers le titre : ${parcours.join(', puis ')}.` : ''}${seed && seed >= 5 ? ` Partir de la ${seed}e place et aller au bout : peu d’équipes l’ont fait.` : ''}`,
  );
  // Les héros.
  const st = statsSerie(ligue, finale, ch);
  const mvpF = ligue.palmares.find((x) => x.saison === ligue.saison)?.mvpFinales;
  const heros = st.find((x) => x.id === mvpF) ?? st[0];
  if (heros) {
    const second = st.find((x) => x.id !== heros.id);
    p.push(
      `${choisir(rng, ['Porté par', 'Emmené par', 'Sous l’impulsion de'])} ${nomJoueur(ligue, heros.id)}, MVP des Finales avec ${v1(heros.pts)} points, ${v1(heros.reb)} rebonds et ${v1(heros.ast)} passes de moyenne${second ? `, et bien épaulé par ${nomJoueur(ligue, second.id)} (${v1(second.pts)} points)` : ''}.`,
    );
  }
  const stF = statsSerie(ligue, finale, fin)[0];
  if (stF) p.push(`En face, ${nomJoueur(ligue, stF.id)} (${v1(stF.pts)} points par match) n’a pas suffi aux ${nomEq(ligue, fin)}.`);
  // Surprise ou favori.
  if (prev?.champion === ch)
    p.push('Les pronostics d’avant-saison les donnaient favoris : ils ont tenu leur rang, ce qui n’a rien d’évident sur une saison de 82 matchs.');
  else if (predit && predit >= 7)
    p.push(
      `Personne ne les attendait là : les médias les voyaient ${ordinal(predit)} de leur conférence avant la saison. C’est l’une des plus grandes surprises de ces dernières années.`,
    );
  else if (prev)
    p.push(`Avant la saison, les pronostics misaient plutôt sur les ${nomEq(ligue, prev.champion)}. Les ${nomEq(ligue, ch)} ont fait mentir les experts.`);
  // Place dans l'histoire du club.
  const titres = trophees(ligue, ch)
    .nba.map((t) => t.saison)
    .sort((a, c) => a - c);
  const n = titres.length;
  const precedent = titres.filter((s) => s < ligue.saison).at(-1);
  if (n <= 1) p.push(`C’est le tout premier titre de l’histoire de la franchise. ${villeEq(ligue, ch).split(' ')[0]} peut faire la fête.`);
  else if (precedent && ligue.saison - precedent >= 15)
    p.push(`C’est le ${ordinal(n)} titre du club, le premier depuis ${precedent} : ${ligue.saison - precedent} ans d’attente.`);
  else if (precedent === ligue.saison - 1) p.push(`C’est le ${ordinal(n)} titre du club, et le deuxième de suite : une dynastie se dessine-t-elle ?`);
  else p.push(`C’est le ${ordinal(n)} titre de l’histoire du club.`);
  return p;
}

/** Article d'une série de playoffs (avant les Finales). */
export function corpsSerie(ligue: Ligue, s: Serie): string[] {
  const g = s.vainqueur!;
  const pd = g === s.haut ? s.bas : s.haut;
  const seedG = g === s.haut ? s.seedHaut : s.seedBas;
  const seedP = g === s.haut ? s.seedBas : s.seedHaut;
  const p: string[] = [];
  const vp = Math.min(s.vHaut, s.vBas);
  p.push(
    `${NOM_TOUR[s.tour][0].toUpperCase() + NOM_TOUR[s.tour].slice(1)} : les ${villeEq(ligue, g)} (${ordinal(seedG)}) ${vp === 0 ? 'balaient' : 'éliminent'} les ${villeEq(ligue, pd)} (${ordinal(seedP)}) ${score(s)}${vp >= (s.aGagner ?? 4) - 1 ? ' dans un dernier match à couper le souffle' : ''}.`,
  );
  if (seedG > seedP + 2) p.push(`C’est une vraie surprise : les ${nomEq(ligue, pd)} avaient l’avantage du terrain et partaient favoris.`);
  const sg = statsSerie(ligue, s, g)[0];
  const sp = statsSerie(ligue, s, pd)[0];
  if (sg) p.push(`${nomJoueur(ligue, sg.id)} a mené les siens avec ${v1(sg.pts)} points, ${v1(sg.reb)} rebonds et ${v1(sg.ast)} passes par match.`);
  if (sp) p.push(`Côté ${nomEq(ligue, pd)}, ${nomJoueur(ligue, sp.id)} (${v1(sp.pts)} points de moyenne) termine la saison sur une déception.`);
  return p;
}

/** Titre d'un article d'award. */
export function titreAward(ligue: Ligue, a: ResultatAward): string {
  const v = a.votes[0];
  if (!v) return INFOS_AWARD[a.type].nom;
  if (a.type === 'coach') return `${v.nom} (${nomEq(ligue, v.equipeId)}) élu coach de l’année`;
  if (a.type === 'gm') return `${v.nom} (${nomEq(ligue, v.equipeId)}) élu GM de l’année`;
  const libelle: Partial<Record<TypeAward, string>> = {
    mvp: 'MVP de la saison',
    dpoy: 'défenseur de l’année',
    roy: 'rookie de l’année',
    mip: 'joueur ayant le plus progressé',
    sixieme: '6e homme de l’année',
  };
  return `${v.nom} élu ${libelle[a.type] ?? INFOS_AWARD[a.type].nom}`;
}

/** Article d'une récompense : la saison du lauréat, son équipe, le vote, les poursuivants. */
export function corpsAward(ligue: Ligue, a: ResultatAward): string[] {
  const rng = new Aleatoire(hacher('award' + a.type + ligue.saison));
  const [v, v2, v3] = a.votes;
  if (!v) return [];
  const p: string[] = [];
  const unanime = v.premiers >= 100;
  const large = v2 ? v.points >= v2.points * 1.6 : true;
  const serre = v2 ? v.points - v2.points <= Math.max(15, v.points * 0.08) : false;
  const b = bilanSaison(ligue, v.equipeId);
  const s = ligue.stats.saison[v.id];
  const m = s && s.mj ? moyennes(s) : null;
  const equipe = `les ${villeEq(ligue, v.equipeId)} (${b.v}-${b.d}, ${ordinal(b.rang)} à l’${b.conf})`;
  const vote = unanime
    ? 'à l’unanimité, avec la totalité des votes de 1re place'
    : `avec ${v.points} points et ${v.premiers} vote${v.premiers > 1 ? 's' : ''} de 1re place${serre ? ', au terme d’un vote très serré' : large ? ', sans réelle concurrence' : ''}`;
  switch (a.type) {
    case 'mvp':
    case 'dpoy':
    case 'roy':
    case 'sixieme': {
      const role =
        a.type === 'mvp'
          ? 'le trophée de MVP'
          : a.type === 'dpoy'
            ? 'le trophée de défenseur de l’année'
            : a.type === 'roy'
              ? 'le titre de rookie de l’année'
              : 'le trophée de 6e homme de l’année';
      p.push(`${v.nom} remporte ${role} ${vote}.`);
      if (m) {
        const def = a.type === 'dpoy' ? `, ${v1(m.stl)} interceptions et ${v1(m.blk)} contres` : '';
        p.push(
          `${choisir(rng, ['Sa saison', 'Ses chiffres', 'Son exercice'])} : ${v1(m.pts)} points, ${v1(m.reb)} rebonds et ${v1(m.ast)} passes en ${v1(m.min)} minutes${def}, sur ${m.mj} matchs${a.type === 'sixieme' ? `, dont seulement ${m.tit} comme titulaire` : ''}.`,
        );
      }
      if (a.type === 'roy') {
        const draft = (ligue.historiqueDrafts ?? []).flatMap((d) => d.choix.map((c) => ({ ...c, saison: d.saison }))).find((c) => c.joueurId === v.id);
        if (draft)
          p.push(
            draft.numero <= 3
              ? `Choisi en n°${draft.numero} de la draft, il a assumé son statut.`
              : `Choisi seulement en n°${draft.numero} de la draft, il a surpris tout le monde.`,
          );
      }
      p.push(
        a.type === 'sixieme'
          ? `${choisir(rng, ['Une arme décisive en sortie de banc pour les', 'Le premier remplaçant le plus redouté de la ligue, au service des'])} ${equipe.slice(4)}.`
          : b.rang <= 4
            ? `${choisir(rng, ['Il a porté', 'Il a été le moteur de', 'Il a tiré vers le haut'])} ${equipe}, l’une des meilleures équipes de la saison.`
            : b.rang <= 10
              ? `Son équipe, ${equipe}, a joué les premiers rôles${b.rang > 6 ? ' sans dominer' : ''}.`
              : `Son équipe, ${equipe}, n’a pas joué les playoffs : c’est sa performance individuelle qui a convaincu.`,
      );
      break;
    }
    case 'mip':
      p.push(`${v.nom} est élu joueur ayant le plus progressé ${vote}. Sa progression : ${v.stats}.`);
      p.push(`Un joueur de rotation devenu un vrai rouage chez ${equipe}.`);
      break;
    case 'coach':
    case 'gm': {
      const attendu = /attendu : (\d+)/.exec(v.stats)?.[1];
      p.push(`${v.nom} est élu ${a.type === 'coach' ? 'coach' : 'GM'} de l’année ${vote}.`);
      p.push(
        a.type === 'coach'
          ? `Ses ${nomEq(ligue, v.equipeId)} ont bouclé la saison à ${b.v}-${b.d}${attendu ? `, alors que les médias leur promettaient ${attendu} victoires` : ''} : ${Number(attendu ?? 0) + 8 <= b.v ? 'une saison bien au-delà des attentes' : 'une domination de bout en bout'}.`
          : `Recrues bien choisies, joueurs qui progressent, objectifs atteints : les ${nomEq(ligue, v.equipeId)} (${b.v}-${b.d}${/([+-]\d+) victoires/.test(v.stats) ? `, ${/([+-]\d+) victoires/.exec(v.stats)![1]} victoires par rapport à la saison passée` : ''}) récoltent les fruits de sa gestion.`,
      );
      break;
    }
    default:
      p.push(`${v.nom} (${nomEq(ligue, v.equipeId)}) en tête du vote.`);
  }
  // Les poursuivants.
  const poursuivant = (x: typeof v) => `${x.nom} (${nomEq(ligue, x.equipeId)}, ${x.stats})`;
  if (v2 && v3) p.push(`Sur le podium, ${poursuivant(v2)} termine 2e avec ${v2.points} points, devant ${poursuivant(v3)}, 3e avec ${v3.points} points.`);
  else if (v2) p.push(`${poursuivant(v2)} termine 2e avec ${v2.points} points.`);
  // Surprise : le lauréat n'était pas attendu (équipe hors playoffs pour un award collectif, ou outsider du vote).
  if (a.type === 'mvp' && b.rang > 6) p.push('Un MVP issu d’une équipe hors du top 6 : un choix rare, qui dit tout de sa saison.');
  if (v2 && serre) p.push(`Le débat a fait rage jusqu’au bout : ${v2.nom} avait de solides arguments.`);
  return p;
}
