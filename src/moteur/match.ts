// Moteur de match : simulation possession par possession.
// Chaque possession dépend des attributs des 10 joueurs sur le terrain, de leur fatigue,
// de leur forme et de leur moral, de l'avantage du terrain et d'une part de hasard contrôlée.

import type { Aleatoire } from './rng';
import { TACTIQUE_DEFAUT, effets, type EffetsTactiques, type Tactique } from './tactiques';
import type { ActionMatch, Joueur, LigneStats, ResultatMatch, PhaseMatch } from './types';

export interface ContexteEquipe {
  equipeId: string;
  joueurs: Joueur[]; // joueurs disponibles (non blessés)
  /** Joue le 2e soir d'un back-to-back : énergie de départ réduite. */
  backToBack?: boolean;
  /** Tactique de l'équipe (attaque, défense, rotation). */
  tactique?: Tactique;
  /** Petit bonus de réussite apporté par le coach (sens tactique). */
  bonusTirs?: number;
  /** Bonus défensif (assistant défense) : retiré à la réussite adverse. */
  bonusDefense?: number;
  /** Multiplicateur de fatigue lié au préparateur physique. */
  fatigueStaff?: number;
}

export interface OptionsMatch {
  id: string;
  /** terrain neutre (match à l'étranger) : pas d'avantage du terrain */
  neutre?: boolean;
  jour: number;
  phase: PhaseMatch;
  /** En playoffs, les titulaires jouent davantage. */
  intensitePlayoffs?: boolean;
  /** Enregistre le déroulé action par action (match en direct). Ne change pas le résultat. */
  journal?: boolean;
  /** Décisions prises en direct (temps morts, discours, tactique, cinq), appliquées à leur moment. */
  interventions?: Intervention[];
  /** Écart du niveau de la ligue avec celui du départ (voir `etalonLigue`) : les tirs sont jugés par rapport à la ligue. */
  etalon?: EtalonLigue;
}

/** Attributs qui décident de la réussite des tirs. */
const CLES_ETALON = ['tir3', 'miDistance', 'finition', 'defExt', 'defInt', 'contre', 'passe'] as const;
export type EtalonLigue = Record<(typeof CLES_ETALON)[number] | 'general' | 'part3', number> & {
  /** Thermostat de la saison en cours : petit ajustement de la réussite si la moyenne de points s'écarte de la cible. */
  ajustement?: number;
};

/** Points visés par équipe et par match (vraie NBA ≈ 115 ; ici 115 à 119, idéalement 117-118). */
export const POINTS_CIBLE = 117.5;

/** Ajustement de réussite d'après la moyenne de la saison en cours (après assez de matchs), borné à ±2 %. */
export function ajustementPoints(moyenne: number | null): number {
  if (moyenne == null) return 0;
  return Math.max(-0.02, Math.min(0.02, (POINTS_CIBLE - moyenne) * 0.003));
}

/** Moyennes des 300 meilleurs joueurs au début d'une partie (joueurs réels). */
export const REFERENCE_ETALON: EtalonLigue = {
  tir3: 67.5,
  miDistance: 55.5,
  finition: 60.4,
  defExt: 57.8,
  defInt: 48.7,
  contre: 38.9,
  passe: 52.4,
  general: 77.35,
  part3: 0.407,
};

/**
 * Écart entre le niveau actuel de la ligue (300 meilleurs) et celui du départ, attribut par attribut.
 * Comme en vraie NBA, si toute la ligue progresse, l'efficacité moyenne bouge peu : un tir se juge face aux autres.
 */
export function etalonLigue(joueurs: Joueur[]): EtalonLigue {
  const top = [...joueurs].sort((a, b) => b.general - a.general).slice(0, 300);
  const e = {} as EtalonLigue;
  for (const c of CLES_ETALON) e[c] = top.reduce((s, j) => s + j.attributs[c], 0) / Math.max(1, top.length) - REFERENCE_ETALON[c];
  e.general = top.reduce((s, j) => s + j.general, 0) / Math.max(1, top.length) - REFERENCE_ETALON.general;
  e.part3 = top.reduce((s, j) => s + j.tendances.part3, 0) / Math.max(1, top.length) - REFERENCE_ETALON.part3;
  return e;
}

export type Discours = 'calme' | 'motivant' | 'exigeant';

/** Décision du coach pendant le match en direct, à la seconde de jeu `t` (depuis le coup d'envoi). */
export interface Intervention {
  t: number;
  equipeId: string;
  tempsMort?: boolean;
  discours?: Discours;
  /** nouvelle tactique (attaque, défense, rythme, volume à 3 pts, prise à deux) */
  tactique?: Partial<Pick<Tactique, 'rythme' | 'attaque' | 'volume3' | 'defense' | 'priseADeux'>>;
  /** cinq imposé sur le terrain */
  cinq?: string[];
}

/** Constantes calées sur les moyennes NBA récentes (~99 possessions, ~115 pts par équipe). */
export const CONSTANTES = {
  dureeQuart: 720,
  dureeProlongation: 300,
  dureePossession: 14.2,
  avantageTerrain: 0.012,
  tauxPerteBase: 0.136,
  partInterception: 0.6,
  fauteNonTirBase: 0.085,
  bonusFautesEquipe: 5,
  orebBase: 0.255,
  rebondsEquipe: 0.09,
  tauxAssiste: { cercle: 0.56, mi: 0.42, trois: 0.8 },
  fauteTir: { cercle: 0.155, mi: 0.05, trois: 0.016 },
  reussiteBase: { cercle: 0.6355, mi: 0.436, trois: 0.381 },
};

type TypeTir = 'cercle' | 'mi' | 'trois';

interface EtatJoueur {
  j: Joueur;
  ligne: LigneStats;
  energie: number;
  /** minutes visées sur le match (secondes) */
  cible: number;
  rangRotation: number;
  surTerrain: boolean;
  entreeA: number;
  exclu: boolean;
  /** effet forme + moral, en points d'attribut */
  bonus: number;
  /** coup de fouet temporaire (temps mort, discours) */
  boost?: number;
  boostFin?: number;
}

interface EtatEquipe {
  id: string;
  joueurs: EtatJoueur[];
  terrain: EtatJoueur[];
  points: number;
  quarts: number[];
  fautesQuart: number;
  domicile: boolean;
  rythme: number;
  dernierChangement: number;
  tactique: Tactique;
  /** multiplicateur de fatigue (rythme rapide, press) */
  fatigue: number;
  /** joueurs choisis pour les fins de match serrées */
  finDeMatch: Set<string>;
  bonusTirs: number;
  bonusDefense: number;
}

const ORDRE_POSTE = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 } as const;
const estGrand = (j: Joueur) => j.poste === 'PF' || j.poste === 'C';
const estArriere = (j: Joueur) => j.poste === 'PG' || j.poste === 'SG';

function ligneVide(j: Joueur, titulaire: boolean): LigneStats {
  return {
    joueurId: j.id,
    equipeId: j.equipeId,
    titulaire,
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
  };
}

/** Choisit un cinq équilibré : au moins un arrière, au moins un intérieur, pas plus de 3 de chaque. */
export function choisirCinq(joueurs: Joueur[]): Joueur[] {
  const tries = [...joueurs].sort((a, b) => b.general - a.general);
  const cinq: Joueur[] = [];
  for (const j of tries) {
    if (cinq.length === 5) break;
    const arrieres = cinq.filter(estArriere).length;
    const grands = cinq.filter(estGrand).length;
    if (estArriere(j) && arrieres >= 3) continue;
    if (estGrand(j) && grands >= 3) continue;
    const restants = 5 - cinq.length;
    if (restants === 1 && arrieres === 0 && !estArriere(j)) continue;
    if (restants === 1 && grands === 0 && !estGrand(j)) continue;
    cinq.push(j);
  }
  for (const j of tries) if (cinq.length < 5 && !cinq.includes(j)) cinq.push(j);
  return cinq.sort((a, b) => ORDRE_POSTE[a.poste] - ORDRE_POSTE[b.poste]);
}

/** Minutes cibles selon le rang dans la rotation (titulaires puis banc). */
const MINUTES_RANG = [35, 34, 33, 32, 30, 25, 21, 17, 13, 0, 0, 0, 0, 0, 0, 0];
const MINUTES_RANG_PLAYOFFS = [39, 38, 37, 35, 33, 23, 17, 12, 6, 0, 0, 0, 0, 0, 0, 0];

function preparerEquipe(ctx: ContexteEquipe, domicile: boolean, opts: OptionsMatch, rng: Aleatoire): EtatEquipe {
  const t = ctx.tactique ?? TACTIQUE_DEFAUT;
  // Cinq de départ : celui de la tactique si ses joueurs sont disponibles, complété automatiquement.
  const choisis = (t.cinq ?? []).map((id) => ctx.joueurs.find((j) => j.id === id)).filter((j): j is Joueur => !!j);
  const minutesManuelles = t.minutes && Object.keys(t.minutes).length > 0;
  // Un titulaire manque : c'est le remplaçant à qui tu donnes le plus de minutes qui débute, pas un joueur sans temps de jeu.
  const relais = ctx.joueurs
    .filter((j) => !choisis.includes(j) && (t.minutes?.[j.id] ?? 0) > 0)
    .sort((a, b) => t.minutes![b.id] - t.minutes![a.id] || b.general - a.general);
  const cinq =
    choisis.length === 5
      ? choisis
      : choisis.length
        ? [...new Set([...choisis, ...relais, ...choisirCinq(ctx.joueurs.filter((j) => !choisis.includes(j)))])].slice(0, 5)
        : choisirCinq(ctx.joueurs);
  const banc = ctx.joueurs
    .filter((j) => !cinq.includes(j))
    .sort((a, b) => (minutesManuelles ? (t.minutes![b.id] ?? 0) - (t.minutes![a.id] ?? 0) : 0) || b.general - a.general);
  const rotation = [...cinq, ...banc];
  const table = opts.intensitePlayoffs ? MINUTES_RANG_PLAYOFFS : MINUTES_RANG;
  // Ajuste les minutes au talent et à l'endurance (ou applique celles du coach), puis normalise à 240 minutes.
  const brut = rotation.map((j, i) => {
    if (minutesManuelles) {
      const m = t.minutes![j.id] ?? 0;
      return opts.intensitePlayoffs && i < 5 ? m * 1.08 : m;
    }
    let m = table[i] ?? 0;
    if (m > 0) m *= 0.85 + (j.attributs.endurance / 100) * 0.2;
    if (i < 5 && j.general >= 90) m += 1.5;
    return m;
  });
  const somme = brut.reduce((a, b) => a + b, 0);
  const energieDepart = ctx.backToBack ? 0.94 : 1;
  const joueurs: EtatJoueur[] = rotation.map((j, i) => ({
    j,
    ligne: ligneVide(j, i < 5),
    energie: energieDepart,
    cible: somme > 0 ? (brut[i] / somme) * 240 * 60 : 0,
    rangRotation: i,
    surTerrain: i < 5,
    entreeA: 0,
    exclu: false,
    // Forme, moral et « soirée » du jour : un joueur irrégulier a des soirs avec et des soirs sans.
    bonus: j.forme * 0.6 + (j.moral - 60) / 12 + rng.normale(0, (100 - j.attributs.regularite) / 9),
  }));
  const vitesseMoy = cinq.reduce((s, j) => s + j.attributs.vitesse, 0) / 5;
  return {
    id: ctx.equipeId,
    joueurs,
    terrain: joueurs.slice(0, 5),
    points: 0,
    quarts: [],
    fautesQuart: 0,
    domicile,
    rythme: 1 + (vitesseMoy - 68) / 600,
    dernierChangement: 0,
    tactique: t,
    fatigue: (t.rythme === 'rapide' ? 1.1 : t.rythme === 'lent' ? 0.92 : 1) * (t.defense === 'press' ? 1.2 : 1) * (ctx.fatigueStaff ?? 1),
    bonusTirs: ctx.bonusTirs ?? 0,
    bonusDefense: ctx.bonusDefense ?? 0,
    finDeMatch: new Set((t.finDeMatch ?? []).filter((id) => ctx.joueurs.some((j) => j.id === id))),
  };
}

/**
 * Sans créateurs sur le terrain, les tirs sont de moins bonne qualité : un cinq de joueurs de rôle
 * ne peut pas simplement « prendre les tirs des stars » avec la même réussite.
 */
function penaliteCreation(terrain: EtatJoueur[]): number {
  const usage = terrain.reduce((s, e) => s + e.j.tendances.usage, 0);
  const meilleur = Math.max(...terrain.map((e) => e.j.general));
  return Math.min(0.05, Math.max(0, 104 - usage) * 0.0021 + Math.max(0, 81 - meilleur) * 0.0012);
}

/** Valeur effective d'un attribut : fatigue, forme et moral comptent. */
function attr(e: EtatJoueur, cle: keyof Joueur['attributs']): number {
  const fatigue = (1 - e.energie) * 22;
  return e.j.attributs[cle] + e.bonus + (e.boost ?? 0) - fatigue;
}

export function simulerMatch(dom: ContexteEquipe, ext: ContexteEquipe, rng: Aleatoire, opts: OptionsMatch): ResultatMatch {
  const D = preparerEquipe(dom, !opts.neutre, opts, rng);
  const E = preparerEquipe(ext, false, opts, rng);
  const faits: string[] = [];
  const actions: ActionMatch[] = [];
  let attaque = rng.chance(0.5) ? D : E;
  let temps = 0; // secondes écoulées dans la période
  let periode = 0;
  let tempsTotal = 0;
  const C = CONSTANTES;

  const adversaire = (eq: EtatEquipe) => (eq === D ? E : D);
  let dureeCourante: number = C.dureeQuart;

  /** Note une action dans le journal du direct (aucun tirage aléatoire : le match reste identique). */
  const noter = (type: ActionMatch['type'], texte: string, eq: EtatEquipe | null = null) => {
    if (!opts.journal) return;
    const energie: Record<string, number> = {};
    for (const e of [...D.joueurs, ...E.joueurs]) energie[e.j.id] = Math.round(e.energie * 100) / 100;
    actions.push({
      periode,
      restant: Math.max(0, Math.round(dureeCourante - temps)),
      equipeId: eq?.id ?? null,
      type,
      texte,
      scoreDom: D.points,
      scoreExt: E.points,
      terrainDom: D.terrain.map((e) => e.j.id),
      terrainExt: E.terrain.map((e) => e.j.id),
      energie,
      box: [...D.joueurs, ...E.joueurs].map((e) => ({ ...e.ligne })),
    });
  };
  const nom = (e: EtatJoueur) => e.j.nom;

  const ajouterTemps = (dt0: number) => {
    // Jamais au-delà de la fin de la période : le temps joué colle toujours à la durée du match.
    const dt = Math.max(0, Math.min(dt0, dureeCourante - temps));
    for (const eq of [D, E]) {
      for (const e of eq.joueurs) {
        if (e.surTerrain) {
          e.ligne.sec += dt;
          const drain = (0.2 * eq.fatigue) / (600 * (0.5 + e.j.attributs.endurance / 100));
          e.energie = Math.max(0.45, e.energie - drain * dt);
        } else {
          e.energie = Math.min(1, e.energie + 0.0007 * dt);
        }
      }
    }
    temps += dt;
    tempsTotal += dt;
    for (const eq of [D, E]) for (const e of eq.joueurs) if (e.boost && tempsTotal >= (e.boostFin ?? 0)) e.boost = 0;
  };

  // Décisions du coach en direct : appliquées au début de la première possession après leur moment.
  const aAppliquer = [...(opts.interventions ?? [])].sort((a, b) => a.t - b.t);
  const appliquerInterventions = () => {
    while (aAppliquer.length && aAppliquer[0].t <= tempsTotal) {
      const iv = aAppliquer.shift()!;
      const eq = iv.equipeId === D.id ? D : iv.equipeId === E.id ? E : null;
      if (!eq) continue;
      const booster = (v: number, duree: number) => {
        for (const e of eq.joueurs) {
          e.boost = Math.max(e.boost ?? 0, v);
          e.boostFin = tempsTotal + duree;
        }
      };
      if (iv.tempsMort) {
        for (const e of eq.terrain) e.energie = Math.min(1, e.energie + 0.04);
        booster(1.5, 150);
        noter('info', `Temps mort demandé par le coach (${eq.points}-${adversaire(eq).points}).`, eq);
      }
      if (iv.discours) {
        const retard = adversaire(eq).points - eq.points;
        const v = iv.discours === 'calme' ? 2 : iv.discours === 'motivant' ? 3 : retard >= 6 ? 4 : -1;
        booster(v, iv.discours === 'calme' ? 300 : 200);
        if (iv.discours === 'motivant') for (const e of eq.joueurs) e.energie = Math.max(0.45, e.energie - 0.02);
        const textes = {
          calme: 'Discours posé : le coach remet de l’ordre.',
          motivant: 'Discours enflammé : le coach galvanise ses joueurs !',
          exigeant: retard >= 6 ? 'Le coach hausse le ton : réaction attendue.' : 'Le coach hausse le ton… les joueurs n’apprécient pas.',
        };
        noter('info', textes[iv.discours], eq);
      }
      if (iv.tactique) {
        const mult = (t: Tactique) => (t.rythme === 'rapide' ? 1.1 : t.rythme === 'lent' ? 0.92 : 1) * (t.defense === 'press' ? 1.2 : 1);
        const staff = eq.fatigue / mult(eq.tactique);
        eq.tactique = { ...eq.tactique, ...iv.tactique };
        eq.fatigue = mult(eq.tactique) * staff;
        noter('info', 'Changement de tactique demandé depuis le banc.', eq);
      }
      if (iv.cinq && iv.cinq.length === 5) {
        const voulus = iv.cinq.map((id) => eq.joueurs.find((e) => e.j.id === id && !e.exclu)).filter((e): e is EtatJoueur => !!e);
        if (voulus.length === 5) {
          for (const e of eq.terrain) e.surTerrain = false;
          for (const e of voulus) {
            if (!e.surTerrain) e.entreeA = tempsTotal;
            e.surTerrain = true;
          }
          eq.terrain = voulus;
          eq.dernierChangement = tempsTotal + 120; // la rotation automatique attend un peu
          noter('changement', `Le coach fait entrer son cinq : ${voulus.map(nom).join(', ')}.`, eq);
        }
      }
    }
  };

  const marquer = (eq: EtatEquipe, pts: number) => {
    eq.points += pts;
    const q = periode;
    eq.quarts[q] = (eq.quarts[q] ?? 0) + pts;
    for (const e of eq.terrain) e.ligne.pm += pts;
    for (const e of adversaire(eq).terrain) {
      e.ligne.pm -= pts;
      e.ligne.pc = (e.ligne.pc ?? 0) + pts;
    }
  };

  const choisir = (liste: EtatJoueur[], poids: (e: EtatJoueur) => number): EtatJoueur => liste[rng.indexPondere(liste.map(poids))];

  /** Rotation : sortir les joueurs fatigués ou au-dessus de leurs minutes, entrer les plus « en retard ». */
  const gererRotation = (eq: EtatEquipe, dureePeriode: number) => {
    if (tempsTotal - eq.dernierChangement < 75 && temps > 0) return;
    const ecoule = Math.min(1, tempsTotal / (48 * 60));
    const ecart = Math.abs(D.points - E.points);
    const finDeMatch = periode >= 3 && dureePeriode - temps < 330;
    const garbage = periode >= 3 && ((ecart >= 20 && dureePeriode - temps < 480) || (ecart >= 26 && dureePeriode - temps < 660));
    const besoin = (e: EtatJoueur) => {
      if (e.exclu) return -1e9;
      if (garbage) return e.rangRotation * 40 + e.energie * 100;
      if (finDeMatch && ecart <= 12) {
        if (eq.finDeMatch.size) return (eq.finDeMatch.has(e.j.id) ? 2000 : e.cible > 0 ? 600 - e.rangRotation * 60 : -500) + e.energie * 400;
        return (e.cible > 0 ? 1200 - e.rangRotation * 60 : -500) + e.energie * 400;
      }
      const retard = e.cible * ecoule - e.ligne.sec;
      return retard + (e.energie - 0.85) * 900 + (e.cible > 0 ? 0 : -600);
    };
    const disponibles = eq.joueurs.filter((e) => !e.exclu);
    const classement = [...disponibles].sort((a, b) => besoin(b) - besoin(a));
    // Cinq souhaité, avec un minimum d'équilibre des postes.
    const voulu: EtatJoueur[] = [];
    for (const e of classement) {
      if (voulu.length === 5) break;
      const arr = voulu.filter((x) => estArriere(x.j)).length;
      const gr = voulu.filter((x) => estGrand(x.j)).length;
      if (estArriere(e.j) && arr >= 3) continue;
      if (estGrand(e.j) && gr >= 3) continue;
      voulu.push(e);
    }
    for (const e of classement) if (voulu.length < 5 && !voulu.includes(e)) voulu.push(e);
    // Hystérésis : on ne change que si l'écart de besoin est net.
    let change = false;
    const entrees: string[] = [];
    for (const sortant of [...eq.terrain]) {
      if (voulu.includes(sortant) && !sortant.exclu) continue;
      const entrant = voulu.find((v) => !v.surTerrain);
      if (!entrant) continue;
      if (!sortant.exclu && !garbage && besoin(entrant) - besoin(sortant) < 120) continue;
      sortant.surTerrain = false;
      entrant.surTerrain = true;
      eq.terrain[eq.terrain.indexOf(sortant)] = entrant;
      change = true;
      entrees.push(`${nom(entrant)} remplace ${nom(sortant)}`);
    }
    if (change) {
      eq.dernierChangement = tempsTotal;
      noter('changement', `Changement : ${entrees.join(', ')}.`, eq);
    }
  };

  const fauteJoueur = (eq: EtatEquipe, e: EtatJoueur) => {
    e.ligne.pf++;
    eq.fautesQuart++;
    if (e.ligne.pf >= 6) {
      e.exclu = true;
      faits.push(`${e.j.nom} est exclu pour six fautes.`);
      noter('faute', `${e.j.nom} commet sa sixième faute : il est exclu !`, eq);
      // Remplacement immédiat par le joueur le plus frais du banc.
      const remplacant = eq.joueurs
        .filter((x) => !x.surTerrain && !x.exclu)
        .sort((a, b) => b.energie * 100 - b.rangRotation * 3 - (a.energie * 100 - a.rangRotation * 3))[0];
      if (remplacant && e.surTerrain) {
        e.surTerrain = false;
        remplacant.surTerrain = true;
        eq.terrain[eq.terrain.indexOf(e)] = remplacant;
      }
    }
  };

  const lancers = (eq: EtatEquipe, tireur: EtatJoueur, n: number): boolean => {
    const pLF = Math.max(0.35, Math.min(0.97, (40 + (attr(tireur, 'lancerFranc') - 25) / 1.25) / 100));
    let dernierRate = false;
    const avant = tireur.ligne.ftm;
    for (let i = 0; i < n; i++) {
      tireur.ligne.fta++;
      if (rng.chance(pLF)) {
        tireur.ligne.ftm++;
        tireur.ligne.pts++;
        marquer(eq, 1);
        dernierRate = false;
      } else dernierRate = true;
    }
    noter('lf', `${nom(tireur)} aux lancers francs : ${tireur.ligne.ftm - avant}/${n}.`, eq);
    return dernierRate;
  };

  /** Rebond : renvoie true si l'attaque le récupère. */
  const rebond = (att: EtatEquipe, def: EtatEquipe, surLF = false): boolean => {
    const rebAtt = att.terrain.reduce((s, e) => s + attr(e, 'rebond'), 0);
    const rebDef = def.terrain.reduce((s, e) => s + attr(e, 'rebond'), 0);
    const base = surLF ? 0.13 : C.orebBase;
    const pOff = base * Math.pow(rebAtt / rebDef, 1.4);
    // Une partie des rebonds est « collective » (sortie de balle) et n'est créditée à personne.
    const credite = !rng.chance(C.rebondsEquipe);
    if (rng.chance(pOff)) {
      if (credite) {
        const r = choisir(att.terrain, (e) => Math.pow(Math.max(10, attr(e, 'rebond')), 2.6));
        r.ligne.oreb++;
        noter('rebond', `Rebond offensif de ${nom(r)} !`, att);
      } else noter('rebond', `Le ballon revient à l'attaque.`, att);
      return true;
    }
    if (credite) choisir(def.terrain, (e) => Math.pow(Math.max(10, attr(e, 'rebond')), 2.2)).ligne.dreb++;
    return false;
  };

  /** Un tir : renvoie 'garde' si l'attaque garde le ballon (rebond offensif). */
  const tir = (att: EtatJoueur[], eqAtt: EtatEquipe, eqDef: EtatEquipe, secondeChance: boolean, fx: EffetsTactiques, tireurImpose?: EtatJoueur): boolean => {
    // Prise à deux : la star adverse (meilleur joueur sur le terrain) tire moins et moins bien.
    const star = eqDef.tactique.priseADeux ? att.reduce((m, e) => (e.j.general > m.j.general ? e : m), att[0]) : null;
    const tireur =
      tireurImpose ?? choisir(att, (e) => Math.pow(Math.max(4, e.j.tendances.usage), fx.concentration) * (0.7 + e.energie * 0.3) * (e === star ? 0.7 : 1));
    const t = tireur.j.tendances;
    // Volume à 3 pts : si toute la ligue s'est mise à tirer de loin, la sélection de tirs reste à un niveau NBA.
    const volume3 = opts.etalon ? Math.max(0.85, Math.min(1.15, REFERENCE_ETALON.part3 / (REFERENCE_ETALON.part3 + opts.etalon.part3))) : 1;
    const part3 = Math.min(0.8, t.part3 * fx.part3 * volume3);
    const p3 = secondeChance ? part3 * 0.6 : part3;
    const pCercle = (1 - p3) * Math.min(0.95, (secondeChance ? t.partCercle + 0.2 : t.partCercle) + fx.partCercle);
    const r = rng.suivant();
    const type: TypeTir = r < p3 ? 'trois' : r < p3 + pCercle ? 'cercle' : 'mi';
    // Défenseur direct : même rang de poste dans le cinq adverse.
    const idx = Math.min(4, eqAtt.terrain.indexOf(tireur));
    const defenseurs = [...eqDef.terrain].sort((a, b) => ORDRE_POSTE[a.j.poste] - ORDRE_POSTE[b.j.poste]);
    const def = defenseurs[idx >= 0 ? idx : 2];
    // Aide défensive près du cercle : le plus souvent le meilleur protecteur, pas toujours.
    const protecteur = choisir(eqDef.terrain, (e) => Math.pow(Math.max(30, attr(e, 'contre') + attr(e, 'defInt')), 3));

    let p: number;
    // Chaque attribut est jugé par rapport au niveau actuel de la ligue (étalon), pas en valeur brute.
    const et = opts.etalon;
    const ea = (e: EtatJoueur, c: (typeof CLES_ETALON)[number]) => attr(e, c) - (et ? et[c] : 0);
    if (type === 'trois') {
      p = C.reussiteBase.trois + (ea(tireur, 'tir3') - 75) / 330 - (ea(def, 'defExt') - 60) * 0.0012;
    } else if (type === 'mi') {
      p = C.reussiteBase.mi + (ea(tireur, 'miDistance') - 65) * 0.0035 - (ea(def, 'defExt') - 60) * 0.0015;
    } else {
      const aide = (ea(protecteur, 'defInt') + ea(protecteur, 'contre')) / 2;
      p = C.reussiteBase.cercle + (ea(tireur, 'finition') - 65) * 0.0038 - (ea(def, 'defInt') - 55) * 0.0008 - (aide - 65) * 0.0016;
      if (secondeChance) p += 0.04;
    }
    if (eqAtt.domicile) p += C.avantageTerrain;
    p += eqAtt.bonusTirs - eqDef.bonusDefense + (et?.ajustement ?? 0);
    // Fin de match serrée : le sang-froid compte.
    if (periode >= 3 && Math.abs(D.points - E.points) <= 5 && temps > C.dureeQuart - 120) {
      p += (attr(tireur, 'sangFroid') - 65) * 0.0015;
    }
    // Qualité de l'attaque collective : passeurs et créateurs sur le terrain.
    const passeMoy = att.reduce((s, e) => s + ea(e, 'passe'), 0) / att.length;
    p += (passeMoy - 55) * 0.0008;
    p -= penaliteCreation(att);
    // Talent global : les meilleurs joueurs se créent de meilleurs tirs, les meilleurs défenseurs les compliquent.
    const eg = et ? et.general : 0;
    p += (tireur.j.general - eg - 78) * 0.0025 - (def.j.general - eg - 78) * 0.0012;
    p += type === 'trois' ? fx.p3 : type === 'mi' ? fx.pMi : fx.pCercle;
    if (star) p += tireur === star ? -0.04 : type === 'trois' ? 0.012 : 0.004;
    const plafond = type === 'cercle' ? 0.74 : type === 'mi' ? 0.56 : 0.47;
    p = Math.max(0.12, Math.min(plafond, p));

    // Faute sur le tir ?
    const pFaute = C.fauteTir[type] * (type === 'cercle' ? 0.6 + t.tauxLF * 1.6 : 0.8 + t.tauxLF);
    const fautif = type === 'cercle' && rng.chance(0.5) ? protecteur : def;
    if (rng.chance(pFaute)) {
      fauteJoueur(eqDef, fautif);
      noter('faute', `Faute de ${nom(fautif)} sur le tir de ${nom(tireur)}.`, eqDef);
      const reussi = rng.chance(p * 0.42);
      if (reussi) {
        const pts = type === 'trois' ? 3 : 2;
        enregistrerPanier(tireur, eqAtt, att, type, pts, false, fx);
        const rate = lancers(eqAtt, tireur, 1);
        if (rate) return rebond(eqAtt, eqDef, true);
        return false;
      }
      const rate = lancers(eqAtt, tireur, type === 'trois' ? 3 : 2);
      if (rate) return rebond(eqAtt, eqDef, true);
      return false;
    }

    tireur.ligne.fga++;
    if (type === 'trois') tireur.ligne.tpa++;
    if (rng.chance(p)) {
      enregistrerPanier(tireur, eqAtt, att, type, type === 'trois' ? 3 : 2, true, fx);
      return false;
    }
    // Tir manqué : contré ?
    const pContre = type === 'cercle' ? 0.4 : type === 'mi' ? 0.12 : 0.03;
    const contreur = type === 'cercle' ? protecteur : def;
    const LIB: Record<TypeTir, string> = { trois: 'à 3 points', mi: 'à mi-distance', cercle: 'près du cercle' };
    if (rng.chance(pContre * Math.pow(Math.max(20, attr(contreur, 'contre')) / 55, 1.2))) {
      contreur.ligne.blk++;
      noter('contre', `Contre de ${nom(contreur)} sur ${nom(tireur)} !`, eqDef);
    } else noter('rate', `${nom(tireur)} manque son tir ${LIB[type]}.`, eqAtt);
    return rebond(eqAtt, eqDef);
  };

  const enregistrerPanier = (tireur: EtatJoueur, eq: EtatEquipe, att: EtatJoueur[], type: TypeTir, pts: number, compterTir: boolean, fx: EffetsTactiques) => {
    if (!compterTir) {
      tireur.ligne.fga++;
      if (type === 'trois') tireur.ligne.tpa++;
    }
    tireur.ligne.fgm++;
    if (type === 'trois') tireur.ligne.tpm++;
    tireur.ligne.pts += pts;
    marquer(eq, pts);
    const pAssist = Math.min(0.95, C.tauxAssiste[type] * fx.passes);
    let passe = '';
    if (rng.chance(pAssist)) {
      const autres = att.filter((e) => e !== tireur);
      const passeur = choisir(autres, (e) => Math.pow(e.j.tendances.creation + 0.6, 1.7) * (attr(e, 'passe') / 60));
      passeur.ligne.ast++;
      passe = `, sur une passe de ${nom(passeur)}`;
    }
    if (opts.journal) {
      const verbe =
        type === 'trois'
          ? 'plante un tir à 3 points'
          : type === 'cercle'
            ? tireur.j.attributs.detente >= 72
              ? 'conclut au cercle'
              : 'marque près du cercle'
            : 'marque à mi-distance';
      noter(type === 'trois' ? 'trois' : 'panier', `${nom(tireur)} ${verbe}${passe}${compterTir ? '' : ' et obtient la faute'} (${pts} pts).`, eq);
    }
  };

  const possession = (eqAtt: EtatEquipe, dureePeriode: number) => {
    const eqDef = adversaire(eqAtt);
    const restant = dureePeriode - temps;
    const fx = effets(
      eqAtt.tactique,
      eqDef.tactique,
      eqAtt.terrain.map((e) => e.j),
      eqDef.terrain.map((e) => e.j),
    );
    // Le rythme se joue à deux : chaque équipe impose le sien sur ses possessions, en partie seulement.
    let duree = Math.max(4, Math.min(24, rng.normale((C.dureePossession * fx.duree) / ((eqAtt.rythme + eqDef.rythme) / 2), 4.2)));
    if (restant <= 24 && restant < duree + 3) duree = restant; // dernière possession de la période
    const att = eqAtt.terrain;

    // Perte de balle ?
    const meneur = choisir(att, (e) => attr(e, 'dribble') + attr(e, 'passe'));
    const intDef = eqDef.terrain.reduce((s, e) => s + attr(e, 'interception'), 0) / 5;
    const pPerte =
      fx.pertes *
      C.tauxPerteBase *
      (1 + (intDef - 55) / 220 - ((attr(meneur, 'dribble') + attr(meneur, 'passe')) / 2 - 62) / 260 - (eqAtt.domicile ? 0.02 : 0));
    if (rng.chance(pPerte)) {
      ajouterTemps(Math.max(2, duree * 0.6));
      const fautif = rng.chance(0.55) ? meneur : choisir(att, (e) => e.j.reference.bp + 0.4);
      fautif.ligne.tov++;
      if (rng.chance(0.14)) {
        fauteJoueur(eqAtt, fautif); // passage en force
        noter('perte', `Passage en force de ${nom(fautif)}.`, eqAtt);
      } else if (rng.chance(C.partInterception)) {
        const voleur = choisir(eqDef.terrain, (e) => Math.pow(Math.max(20, attr(e, 'interception')), 2.4));
        voleur.ligne.stl++;
        noter('perte', `Interception de ${nom(voleur)} aux dépens de ${nom(fautif)} !`, eqDef);
      } else noter('perte', `Perte de balle de ${nom(fautif)}.`, eqAtt);
      return;
    }

    ajouterTemps(duree);

    // Faute défensive hors tir (pénalité si l'équipe a dépassé le quota du quart-temps).
    if (rng.chance(C.fauteNonTirBase)) {
      const fautif = choisir(eqDef.terrain, (e) => (estGrand(e.j) ? 1.3 : 1) * (1.4 - attr(e, 'qi') / 150));
      fauteJoueur(eqDef, fautif);
      noter('faute', `Faute de ${nom(fautif)}${eqDef.fautesQuart >= C.bonusFautesEquipe ? ' : lancers francs (pénalité)' : ''}.`, eqDef);
      if (eqDef.fautesQuart >= C.bonusFautesEquipe) {
        const tireur = choisir(att, (e) => e.j.tendances.usage);
        const rate = lancers(eqAtt, tireur, 2);
        if (rate && !rebond(eqAtt, eqDef, true)) return;
        if (!rate) return;
      }
    }

    // Tir, puis éventuelles secondes chances.
    let garde = tir(att, eqAtt, eqDef, false, fx);
    let essais = 0;
    while (garde && essais < 3) {
      essais++;
      const reste = dureePeriode - temps;
      if (reste <= 1) break;
      ajouterTemps(Math.min(reste, Math.max(2, rng.normale(6, 3))));
      garde = tir(att, eqAtt, eqDef, true, fx);
    }
  };

  const jouerPeriode = (duree: number) => {
    temps = 0;
    dureeCourante = duree;
    D.fautesQuart = 0;
    E.fautesQuart = 0;
    D.quarts[periode] = D.quarts[periode] ?? 0;
    E.quarts[periode] = E.quarts[periode] ?? 0;
    // Les pauses permettent de récupérer un peu.
    for (const eq of [D, E]) for (const e of eq.joueurs) e.energie = Math.min(1, e.energie + (periode === 2 ? 0.12 : 0.05));
    while (temps < duree - 0.5) {
      appliquerInterventions();
      gererRotation(D, duree);
      gererRotation(E, duree);
      possession(attaque, duree);
      attaque = adversaire(attaque);
    }
    noter(
      'periode',
      periode < 4 ? `Fin du ${['1er', '2e', '3e', '4e'][periode]} quart-temps : ${D.points}-${E.points}.` : `Fin de la prolongation : ${D.points}-${E.points}.`,
    );
    periode++;
  };

  for (let q = 0; q < 4; q++) jouerPeriode(C.dureeQuart);
  let prolongations = 0;
  while (D.points === E.points) {
    prolongations++;
    jouerPeriode(C.dureeProlongation);
  }
  if (prolongations > 0) faits.push(prolongations === 1 ? 'Match décidé en prolongation.' : `Match décidé après ${prolongations} prolongations.`);

  const box = [...D.joueurs, ...E.joueurs].map((e) => e.ligne);
  const meilleur = [...box].sort((a, b) => b.pts - a.pts)[0];
  if (meilleur) {
    const j = [...D.joueurs, ...E.joueurs].find((e) => e.j.id === meilleur.joueurId)!.j;
    faits.unshift(`Meilleur marqueur : ${j.nom} (${meilleur.pts} pts, ${meilleur.oreb + meilleur.dreb} rbd, ${meilleur.ast} pd).`);
  }
  return {
    id: opts.id,
    jour: opts.jour,
    phase: opts.phase,
    domicile: D.id,
    exterieur: E.id,
    scoreDom: D.points,
    scoreExt: E.points,
    quartsDom: D.quarts,
    quartsExt: E.quarts,
    box,
    faits,
    ...(opts.journal ? { actions } : {}),
  };
}
