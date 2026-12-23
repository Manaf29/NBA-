import { LIGUE } from './marque';
// Mode Commissaire : les matchs de saison régulière joués à l'étranger. Chaque saison, des villes se portent
// candidates (5 à 10 selon le rayonnement de la NBA). Tu fixes le nombre de matchs (1 à 4), tu choisis une ville,
// puis l'affiche parmi celles que cette ville réclame (ton directeur de l'international te conseille). Le match
// existant entre les deux équipes est déplacé à la date prévue pour cette ville, sur terrain neutre.

import { publier } from './actualites';
import { audiencesDe, estRivalite } from './audiences';
import { notifier } from './notifications';
import { Aleatoire, hacher } from './rng';
import { formaterDate, type Ligue } from './saison';
import { siegeDe } from './siege';

export interface VilleEtranger {
  id: string;
  ville: string;
  pays: string;
  drapeau: string;
  salle: string;
  places: number;
  /** codes pays des joueurs que le public local veut voir */
  codes: string[];
  /** recette d'un match pour la ligue (M$) */
  revenus: number;
  /** rayonnement mondial apporté */
  mondial: number;
  /** fatigue du voyage pour les joueurs (effet sur la NBPA) */
  fatigue: number;
  image?: number;
  /** jours de la saison où la ville peut accueillir le match */
  fenetre: [number, number];
  /** intérêt de base (0-100) */
  attrait: number;
}

const v = (
  id: string,
  ville: string,
  pays: string,
  drapeau: string,
  salle: string,
  places: number,
  codes: string[],
  revenus: number,
  mondial: number,
  fatigue: number,
  fenetre: [number, number],
  attrait: number,
  image?: number,
): VilleEtranger => ({ id, ville, pays, drapeau, salle, places, codes, revenus, mondial, fatigue, fenetre, attrait, image });

export const VILLES_ETRANGER: VilleEtranger[] = [
  v('paris', 'Paris', 'France', '🇫🇷', 'Accor Arena', 20300, ['FR'], 32, 2.5, 0.8, [72, 95], 90),
  v('londres', 'Londres', 'Royaume-Uni', '🇬🇧', 'O2 Arena', 20000, ['GB'], 30, 2.2, 0.8, [72, 95], 85),
  v('mexico', 'Mexico', 'Mexique', '🇲🇽', 'Arena CDMX', 22300, ['MX'], 22, 1.6, 0.3, [18, 45], 80),
  v('berlin', 'Berlin', 'Allemagne', '🇩🇪', 'Uber Arena', 17000, ['DE'], 24, 1.8, 0.9, [72, 95], 70),
  v('madrid', 'Madrid', 'Espagne', '🇪🇸', 'Movistar Arena', 17000, ['ES'], 22, 1.8, 0.9, [72, 95], 70),
  v('milan', 'Milan', 'Italie', '🇮🇹', 'Unipol Forum', 12700, ['IT'], 18, 1.5, 0.9, [72, 95], 60),
  v('belgrade', 'Belgrade', 'Serbie', '🇷🇸', 'Štark Arena', 18400, ['RS', 'BA', 'HR', 'SI', 'ME'], 14, 1.5, 1, [72, 95], 62),
  v('istanbul', 'Istanbul', 'Turquie', '🇹🇷', 'Sinan Erdem Dome', 16000, ['TR'], 16, 1.5, 1, [72, 95], 55),
  v('abudhabi', 'Abu Dhabi', 'Émirats arabes unis', '🇦🇪', 'Etihad Arena', 18000, [], 48, 1.6, 1.2, [5, 30], 75, -1.5),
  v('tokyo', 'Tokyo', 'Japon', '🇯🇵', 'Saitama Super Arena', 21000, ['JP'], 30, 2, 1.6, [35, 60], 65),
  v('manille', 'Manille', 'Philippines', '🇵🇭', 'Mall of Asia Arena', 20000, ['PH'], 20, 2, 1.6, [35, 60], 70),
  v('shanghai', 'Shanghai', 'Chine', '🇨🇳', 'Mercedes-Benz Arena', 18000, ['CN'], 40, 2.5, 1.6, [5, 30], 60, -1),
  v('melbourne', 'Melbourne', 'Australie', '🇦🇺', 'Rod Laver Arena', 15000, ['AU', 'NZ'], 22, 1.6, 1.8, [35, 60], 60),
  v('lagos', 'Lagos', 'Nigeria', '🇳🇬', 'Eko Atlantic Arena', 15000, ['NG', 'CM', 'CD', 'SS', 'GN'], 10, 2.2, 1.4, [72, 95], 55),
  v('dakar', 'Dakar', 'Sénégal', '🇸🇳', 'Dakar Arena', 15000, ['SN', 'ML', 'GN'], 8, 2, 1.2, [72, 95], 50),
  v('rio', 'Rio de Janeiro', 'Brésil', '🇧🇷', 'Farmasi Arena', 15000, ['BR', 'AR'], 16, 1.6, 0.9, [125, 145], 55),
  v('johannesburg', 'Johannesburg', 'Afrique du Sud', '🇿🇦', 'Ellis Park Arena', 14000, ['ZA'], 10, 1.8, 1.4, [72, 95], 45),
];

export const villeEtranger = (id: string) => VILLES_ETRANGER.find((x) => x.id === id);
export const villeParNom = (nom: string) => VILLES_ETRANGER.find((x) => x.ville === nom);

export interface MatchEtranger {
  ville: string;
  matchId: string;
  dom: string;
  ext: string;
  jour: number;
  jourOrigine: number;
  revenus: number;
  mondial: number;
}

export interface EtatEtranger {
  saison: number;
  /** nombre de matchs à l'étranger choisi pour la saison (1 à 4) */
  nombre: number;
  candidates: { ville: string; demande: number }[];
  matchs: MatchEtranger[];
  /** recettes déjà ajoutées aux revenus de la ligue (retirées la saison suivante) */
  revenusComptes: number;
}

export const NOMBRE_MAX_ETRANGER = 4;

const rngE = (ligue: Ligue, sel: string) => new Aleatoire((hacher(`etranger-${sel}`) ^ ligue.graine) >>> 0);

const joueursNBA = (ligue: Ligue) => {
  const ids = new Set(ligue.equipes.map((e) => e.id));
  return Object.values(ligue.joueurs).filter((j) => ids.has(j.equipeId));
};

/** État de la saison (créé au premier appel de la saison : nouvelles villes candidates). */
export function etrangerDe(ligue: Ligue): EtatEtranger {
  const siege = siegeDe(ligue);
  const e = siege.etranger;
  if (e && e.saison === ligue.saison) return e;
  // Les recettes des matchs de la saison passée ne se reproduisent pas d'elles-mêmes.
  if (e) siege.revenus -= e.revenusComptes;
  const rng = rngE(ligue, `candidates-${ligue.saison}`);
  const joueurs = joueursNBA(ligue);
  const mondial = siege.indicateurs.mondial;
  const n = Math.max(5, Math.min(10, Math.round(5 + (mondial - 55) / 5 + rng.entre(-1, 1))));
  const notees = VILLES_ETRANGER.map((x) => {
    const locaux = joueurs.filter((j) => x.codes.includes(j.pays ?? '')).length;
    const demande = Math.round(Math.max(20, Math.min(99, x.attrait * 0.65 + locaux * 5 + (mondial - 60) * 0.5 + rng.normale(0, 8))));
    return { ville: x.id, demande, tirage: demande + rng.normale(0, 15) };
  })
    .sort((a, b) => b.tirage - a.tirage)
    .slice(0, n)
    .map(({ ville, demande }) => ({ ville, demande }))
    .sort((a, b) => b.demande - a.demande);
  siege.etranger = { saison: ligue.saison, nombre: Math.min(2, e?.nombre ?? 2), candidates: notees, matchs: [], revenusComptes: 0 };
  return siege.etranger;
}

export function choisirNombreEtranger(ligue: Ligue, n: number): string | null {
  const e = etrangerDe(ligue);
  if (n < 1 || n > NOMBRE_MAX_ETRANGER) return `Entre 1 et ${NOMBRE_MAX_ETRANGER} matchs par saison.`;
  if (n < e.matchs.length) return `${e.matchs.length} matchs sont déjà programmés : annule-en un d’abord.`;
  e.nombre = n;
  return null;
}

/** Ce que le syndicat des joueurs pense du nombre de matchs à l'étranger. */
export function avisNBPA(n: number): string {
  if (n <= 2) return 'La NBPA est d’accord : c’est l’usage.';
  if (n === 3) return 'La NBPA grince des dents : trois voyages, c’est beaucoup pour les organismes.';
  return 'La NBPA proteste : quatre matchs à l’étranger, les joueurs vont le sentir.';
}

export interface AfficheDemandee {
  a: string;
  b: string;
  score: number;
  raisons: string[];
  conseillee?: boolean;
}

const nomEquipe = (ligue: Ligue, id: string) => ligue.equipes.find((x) => x.id === id)?.nom ?? id;

/** Matchs de saison régulière encore à jouer (assez loin pour organiser le voyage), par paire d'équipes. */
function matchsFuturs(ligue: Ligue): Map<string, { id: string; jour: number; domicile: string; exterieur: string }[]> {
  const m = new Map<string, { id: string; jour: number; domicile: string; exterieur: string }[]>();
  const limite = ligue.jour + 4;
  for (const x of ligue.calendrier) {
    if (x.phase !== 'saison' || x.jour < limite || ligue.resultats[x.id] || x.lieu) continue;
    const k = [x.domicile, x.exterieur].sort().join('-');
    (m.get(k) ?? m.set(k, []).get(k)!).push(x);
  }
  return m;
}

/** Les affiches que réclame une ville : stars, joueurs du pays, popularité, rivalités. */
export function affichesDemandees(ligue: Ligue, villeId: string, n = 6): AfficheDemandee[] {
  const ville = villeEtranger(villeId);
  if (!ville) return [];
  const e = etrangerDe(ligue);
  const deja = new Set(e.matchs.flatMap((m) => [m.dom, m.ext]));
  const pop = audiencesDe(ligue).popularite;
  const joueurs = joueursNBA(ligue);
  const parEquipe = new Map<string, { score: number; locaux: string[]; stars: string[] }>();
  for (const eq of ligue.equipes) {
    const eff = joueurs.filter((j) => j.equipeId === eq.id);
    const locaux = eff.filter((j) => ville.codes.includes(j.pays ?? ''));
    const stars = eff.filter((j) => j.general >= 85).sort((a, b) => b.general - a.general);
    parEquipe.set(eq.id, {
      score: (pop[eq.id] ?? 60) * 0.4 + stars.length * 8 + locaux.reduce((s, j) => s + 10 + Math.max(0, j.general - 70) * 0.6, 0),
      locaux: locaux.map((j) => j.nom),
      stars: stars.slice(0, 2).map((j) => j.nom),
    });
  }
  const futurs = matchsFuturs(ligue);
  const liste: AfficheDemandee[] = [];
  const ids = ligue.equipes.map((x) => x.id).filter((id) => !deja.has(id));
  for (let i = 0; i < ids.length; i++)
    for (let k = i + 1; k < ids.length; k++) {
      const [a, b] = [ids[i], ids[k]];
      if (!futurs.get([a, b].sort().join('-'))?.length) continue;
      const A = parEquipe.get(a)!;
      const B = parEquipe.get(b)!;
      const rival = estRivalite(a, b);
      const score = A.score + B.score + (rival ? 10 : 0);
      const raisons: string[] = [];
      const locaux = [...A.locaux, ...B.locaux];
      if (locaux.length) raisons.push(`${locaux.length > 1 ? 'Joueurs du pays' : 'Joueur du pays'} : ${locaux.slice(0, 3).join(', ')}`);
      const stars = [...A.stars, ...B.stars];
      if (stars.length) raisons.push(`Stars : ${stars.slice(0, 3).join(', ')}`);
      if (rival) raisons.push('Rivalité historique');
      liste.push({ a, b, score, raisons });
    }
  const top = liste.sort((x, y) => y.score - x.score).slice(0, n);
  if (top[0]) top[0].conseillee = true;
  return top;
}

/** Programmer un match à l'étranger : le match existant entre les deux équipes est déplacé dans la ville. */
export function programmerEtranger(ligue: Ligue, villeId: string, a: string, b: string): string | null {
  const siege = siegeDe(ligue);
  const e = etrangerDe(ligue);
  const ville = villeEtranger(villeId);
  if (!ville || !e.candidates.some((c) => c.ville === villeId)) return 'Cette ville n’est pas candidate cette saison.';
  if (ligue.phase !== 'saison') return 'Les matchs à l’étranger se programment avant ou pendant la saison régulière.';
  if (e.matchs.length >= e.nombre) return `Tu as prévu ${e.nombre} match(s) à l’étranger cette saison : augmente le nombre d’abord.`;
  if (e.matchs.some((m) => m.ville === ville.ville)) return `${ville.ville} accueille déjà un match cette saison.`;
  if (e.matchs.some((m) => [m.dom, m.ext].some((x) => x === a || x === b))) return 'Une de ces équipes joue déjà à l’étranger cette saison.';
  const candidats = matchsFuturs(ligue).get([a, b].sort().join('-')) ?? [];
  if (!candidats.length) return 'Plus de match à venir entre ces deux équipes.';
  // D'abord un jour avec une journée de voyage avant et après ; sinon, au moins le jour lui-même libre.
  let marge = 1;
  const occupe = (id: string, jour: number, sauf: string) =>
    ligue.calendrier.some((m) => m.id !== sauf && Math.abs(m.jour - jour) <= marge && (m.domicile === id || m.exterieur === id));
  const joursAvecMatchs = new Set(ligue.calendrier.filter((m) => m.phase === 'saison').map((m) => m.jour));
  // La fenêtre de la ville ; si elle est passée, le plus tôt possible.
  const debut = Math.max(ville.fenetre[0], ligue.jour + 5);
  const fin = Math.max(ville.fenetre[1], debut + 20);
  let choix: { jour: number; match: (typeof candidats)[number] } | null = null;
  for (const mg of [1, 0]) {
    marge = mg;
    for (let j = debut; j <= fin && !choix; j++) {
      if (!joursAvecMatchs.has(j)) continue; // pas pendant la pause du All-Star
      const m = [...candidats].sort((x, y) => Math.abs(x.jour - j) - Math.abs(y.jour - j))[0];
      if (!occupe(a, j, m.id) && !occupe(b, j, m.id)) choix = { jour: j, match: m };
    }
    if (choix) break;
  }
  if (!choix) return 'Impossible de caser ce match dans le calendrier de la ville : essaie une autre affiche.';
  const cal = ligue.calendrier.find((m) => m.id === choix!.match.id)!;
  const jourOrigine = cal.jour;
  cal.jour = choix.jour;
  cal.lieu = ville.ville;
  ligue.calendrier.sort((x, y) => x.jour - y.jour);
  const demande = e.candidates.find((c) => c.ville === villeId)?.demande ?? 60;
  const top = affichesDemandees(ligue, villeId, 1)[0];
  const qualite = Math.min(
    1.25,
    Math.max(
      0.6,
      (affichesDemandees(ligue, villeId, 40).find((x) => [x.a, x.b].sort().join() === [a, b].sort().join())?.score ?? 60) / Math.max(1, top?.score ?? 100),
    ),
  );
  const revenus = Math.round(ville.revenus * (0.7 + demande / 200) * qualite);
  const mondial = Math.round(ville.mondial * (0.6 + demande / 150) * qualite * 10) / 10;
  siege.revenus += revenus;
  e.revenusComptes += revenus;
  const i = siege.indicateurs;
  i.mondial = Math.min(100, i.mondial + mondial);
  const rang = e.matchs.length + 1;
  i.joueurs = Math.max(0, i.joueurs - ville.fatigue * 0.5 - (rang > 2 ? 1.5 : 0));
  if (ville.image) i.image = Math.max(0, i.image + ville.image);
  e.matchs.push({ ville: ville.ville, matchId: cal.id, dom: cal.domicile, ext: cal.exterieur, jour: cal.jour, jourOrigine, revenus, mondial });
  const quand = formaterDate(ligue, cal.jour, false, true);
  publier(ligue, {
    type: 'evenement',
    equipes: [cal.domicile, cal.exterieur],
    joueurs: [],
    titre: `${ville.drapeau} ${nomEquipe(ligue, cal.exterieur)} – ${nomEquipe(ligue, cal.domicile)} à ${ville.ville}`,
    texte: `La ${LIGUE} jouera un match de saison régulière à ${ville.ville} (${ville.salle}, ${ville.places.toLocaleString('fr-FR')} places) le ${quand}.`,
    importance: 2,
  });
  notifier(ligue, {
    cat: 'siege',
    titre: `${ville.drapeau} Match programmé à ${ville.ville}`,
    texte: `Le ${quand}. Recette attendue : ${revenus} M$.`,
    page: 'etranger',
  });
  return null;
}

/** Annuler un match à l'étranger pas encore joué : il revient à sa date (si possible) et chez l'équipe qui reçoit. */
export function annulerEtranger(ligue: Ligue, matchId: string): string | null {
  const siege = siegeDe(ligue);
  const e = etrangerDe(ligue);
  const m = e.matchs.find((x) => x.matchId === matchId);
  const cal = ligue.calendrier.find((x) => x.id === matchId);
  if (!m || !cal) return 'Match introuvable.';
  if (ligue.resultats[matchId] || cal.jour <= ligue.jour) return 'Ce match a déjà été joué.';
  const libre = (id: string) => !ligue.calendrier.some((x) => x.id !== matchId && x.jour === m.jourOrigine && (x.domicile === id || x.exterieur === id));
  if (m.jourOrigine > ligue.jour && libre(cal.domicile) && libre(cal.exterieur)) cal.jour = m.jourOrigine;
  delete cal.lieu;
  ligue.calendrier.sort((x, y) => x.jour - y.jour);
  siege.revenus -= m.revenus;
  e.revenusComptes -= m.revenus;
  siege.indicateurs.mondial = Math.max(0, siege.indicateurs.mondial - m.mondial);
  siege.indicateurs.image = Math.max(0, siege.indicateurs.image - 1);
  e.matchs = e.matchs.filter((x) => x !== m);
  return null;
}

/** Effet durable (cible de l'indicateur mondial) des matchs de la saison. */
export function bonusMondialEtranger(ligue: Ligue): number {
  const e = ligue.siege?.etranger;
  if (!e || e.saison !== ligue.saison) return 0;
  return Math.min(
    4,
    e.matchs.reduce((s, m) => s + m.mondial * 0.4, 0),
  );
}
