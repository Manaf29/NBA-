// Coachs des équipes de l'IA (cahier des charges, section 11) : de vraies carrières.
// Chaque coach a ses attributs, son bilan saison par saison, ses titres et ses trophées.
// Les mauvais résultats (par rapport aux attentes) coûtent des places, les vieux coachs prennent
// leur retraite, les meilleurs entrent au Hall of Fame des coachs.

import { publier } from './actualites';
import { ORIGINES_US } from './noms';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';

export type AttributIA = 'tactique' | 'motivation' | 'developpement';

export interface SaisonCoachIA {
  saison: number;
  equipeId: string;
  v: number;
  d: number;
  resultat: string;
}

/** Carrière avant le début de la partie (inventée, cohérente avec l'âge). */
export interface PasseCoachIA {
  saisons: number;
  v: number;
  d: number;
  titres: number;
  coachAnnee: number;
  playoffs: number;
}

export interface CoachIA {
  id: string;
  nom: string;
  age: number;
  equipeId: string | null;
  attributs: Record<AttributIA, number>;
  avant: PasseCoachIA;
  saisons: SaisonCoachIA[];
  titres: number;
  coachAnnee: number;
  licenciements: number;
  /** saison de la retraite */
  retraite?: number;
  /** saisons sans poste (un coach libre trop longtemps finit par raccrocher) */
  sansPoste?: number;
  /** ancien joueur NBA (id) devenu coach */
  ancienJoueur?: string;
}

export interface CoachHof {
  saison: number;
  coachId: string;
  nom: string;
  equipeId: string;
  resume: string;
}

export interface MouvementCoach {
  saison: number;
  equipeId: string;
  parti: string;
  arrive: string;
  raison: 'licenciement' | 'retraite' | 'depart';
}

export interface RegistreCoachs {
  coachs: Record<string, CoachIA>;
  parEquipe: Record<string, string>;
  hof: CoachHof[];
  mouvements: MouvementCoach[];
  compteur: number;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

function tirerNom(rng: Aleatoire): string {
  const o = ORIGINES_US;
  return `${o.prenoms[rng.entier(0, o.prenoms.length - 1)]} ${o.noms[rng.entier(0, o.noms.length - 1)]}`;
}

function attributs(rng: Aleatoire, moyenne: number): Record<AttributIA, number> {
  const a = () => Math.round(clamp(rng.normale(moyenne, 8), 40, 85));
  return { tactique: a(), motivation: a(), developpement: a() };
}

function passeInvente(rng: Aleatoire, age: number, niveau: number): PasseCoachIA {
  const saisons = Math.max(0, Math.round(rng.entre(0, Math.max(0, age - 38) / 1.4)));
  const pct = clamp(0.5 + (niveau - 60) * 0.008 + rng.normale(0, 0.05), 0.3, 0.7);
  const v = Math.round(saisons * 82 * pct);
  let titres = 0;
  let coachAnnee = 0;
  let playoffs = 0;
  for (let i = 0; i < saisons; i++) {
    if (rng.chance(pct - 0.05)) playoffs++;
    if (rng.chance(Math.max(0, (pct - 0.5) * 0.25))) titres++;
    if (rng.chance(0.03)) coachAnnee++;
  }
  return { saisons, v, d: saisons * 82 - v, titres, coachAnnee, playoffs };
}

function nouveauCoach(reg: RegistreCoachs, rng: Aleatoire, opts: { nom?: string; age?: number; moyenne?: number; passe?: boolean }): CoachIA {
  const age = opts.age ?? rng.entier(36, 50);
  const moyenne = opts.moyenne ?? 57;
  const a = attributs(rng, moyenne);
  const niveau = (a.tactique + a.motivation + a.developpement) / 3;
  const c: CoachIA = {
    id: `coach-${++reg.compteur}`,
    nom: opts.nom ?? tirerNom(rng),
    age,
    equipeId: null,
    attributs: a,
    avant: opts.passe ? passeInvente(rng, age, niveau) : { saisons: 0, v: 0, d: 0, titres: 0, coachAnnee: 0, playoffs: 0 },
    saisons: [],
    titres: 0,
    coachAnnee: 0,
    licenciements: 0,
  };
  reg.coachs[c.id] = c;
  return c;
}

/** Nom historique (avant les carrières) : on le garde pour les parties en cours. */
function nomHistorique(ligue: Ligue, equipeId: string): string {
  return tirerNom(new Aleatoire((hacher('coach' + equipeId) ^ ligue.graine) >>> 0));
}

/** Registre des coachs, créé à la première demande et tenu à jour (expansion, changement d'équipe). */
export function registreCoachs(ligue: Ligue): RegistreCoachs {
  let reg = ligue.coachsIA;
  if (!reg) {
    reg = ligue.coachsIA = { coachs: {}, parEquipe: {}, hof: [], mouvements: [], compteur: 0 };
  }
  synchroniser(ligue, reg);
  return reg;
}

function synchroniser(ligue: Ligue, reg: RegistreCoachs): void {
  // Ton équipe, c'est toi qui la coaches : le coach de l'IA qui y était se retrouve libre.
  const occupant = reg.parEquipe[ligue.equipeJoueur];
  if (occupant) {
    reg.coachs[occupant].equipeId = null;
    delete reg.parEquipe[ligue.equipeJoueur];
  }
  const initial = Object.keys(reg.parEquipe).length === 0;
  for (const e of ligue.equipes) {
    if (e.id === ligue.equipeJoueur || reg.parEquipe[e.id]) continue;
    const rng = new Aleatoire((hacher('coachia' + e.id + ligue.saison) ^ ligue.graine) >>> 0);
    const c = nouveauCoach(reg, rng, initial ? { nom: nomHistorique(ligue, e.id), age: rng.entier(38, 66), moyenne: 60, passe: true } : {});
    c.equipeId = e.id;
    reg.parEquipe[e.id] = c.id;
  }
}

export function coachDe(ligue: Ligue, equipeId: string): CoachIA | null {
  if (equipeId === ligue.equipeJoueur) return null;
  const reg = registreCoachs(ligue);
  const id = reg.parEquipe[equipeId];
  return id ? reg.coachs[id] : null;
}

/** Attribut du coach d'une équipe de l'IA (60 = neutre). */
export function attributCoachIA(ligue: Ligue, equipeId: string, cle: AttributIA): number {
  const reg = ligue.coachsIA;
  const id = reg?.parEquipe[equipeId];
  if (id) return reg!.coachs[id].attributs[cle];
  return coachDe(ligue, equipeId)?.attributs[cle] ?? 60;
}

export function niveauCoach(c: CoachIA): number {
  return Math.round((c.attributs.tactique + c.attributs.motivation + c.attributs.developpement) / 3);
}

/** Bilan complet (avant la partie + dans la partie). */
export function bilanCarriere(c: CoachIA) {
  const v = c.avant.v + c.saisons.reduce((s, x) => s + x.v, 0);
  const d = c.avant.d + c.saisons.reduce((s, x) => s + x.d, 0);
  const playoffs = c.avant.playoffs + c.saisons.filter((s) => !['Pas de playoffs', 'Éliminé au play-in'].includes(s.resultat)).length;
  return {
    saisons: c.avant.saisons + c.saisons.length,
    v,
    d,
    titres: c.avant.titres + c.titres,
    coachAnnee: c.avant.coachAnnee + c.coachAnnee,
    playoffs,
  };
}

export function resumeCoach(c: CoachIA): string {
  const b = bilanCarriere(c);
  const morceaux = [`${b.saisons} saisons`, `${b.v}-${b.d}`];
  if (b.titres) morceaux.push(`${b.titres} titre${b.titres > 1 ? 's' : ''}`);
  if (b.coachAnnee) morceaux.push(`${b.coachAnnee}× coach de l’année`);
  morceaux.push(`${b.playoffs} playoffs`);
  return morceaux.join(' · ');
}

export function scoreHofCoach(c: CoachIA): number {
  const b = bilanCarriere(c);
  return b.titres * 12 + b.coachAnnee * 6 + b.v / 60 + b.playoffs;
}

export const SEUIL_HOF_COACH = 40;
export const AGE_MAX_COACH = 76;

/** Envie d'arrêter : l'âge surtout (à partir de 64 ans), un titre pour finir en beauté, une saison usante. */
export function chanceRetraiteCoach(c: CoachIA, b: { v: number; attendu: number; resultat: string }): number {
  if (c.age >= AGE_MAX_COACH) return 1;
  if (c.age < 64) return 0;
  let p = 0.04 + (c.age - 64) * 0.05;
  if (b.resultat === 'Champion') p += 0.08;
  if (b.v - b.attendu < -8) p += 0.05;
  return Math.min(1, p);
}

/**
 * Fin de saison (après les playoffs) : chaque coach de l'IA inscrit sa saison ;
 * puis licenciements et retraites, et les postes vacants sont pourvus.
 */
export function finDeSaisonCoachs(
  ligue: Ligue,
  bilan: (equipeId: string) => { v: number; d: number; attendu: number; resultat: string },
): MouvementCoach[] {
  const reg = registreCoachs(ligue);
  const rng = new Aleatoire((hacher('coachs-fin' + ligue.saison) ^ ligue.graine) >>> 0);
  const coy = (ligue.awards ?? []).find((a) => a.saison === ligue.saison && a.type === 'coach')?.votes[0]?.equipeId;
  const mouvements: MouvementCoach[] = [];
  const vacants: { equipeId: string; parti: CoachIA; raison: MouvementCoach['raison'] }[] = [];

  for (const [equipeId, id] of Object.entries(reg.parEquipe)) {
    const c = reg.coachs[id];
    const b = bilan(equipeId);
    c.saisons.push({ saison: ligue.saison, equipeId, v: b.v, d: b.d, resultat: b.resultat });
    if (b.resultat === 'Champion') c.titres++;
    if (coy === equipeId) c.coachAnnee++;

    // Retraite : propre à chacun, de plus en plus probable avec l'âge, au plus tard à 76 ans.
    if (rng.chance(chanceRetraiteCoach(c, b))) {
      vacants.push({ equipeId, parti: c, raison: 'retraite' });
      continue;
    }
    // Licenciement : résultats sous les attentes, saisons ratées à la suite. Jamais le champion ni le coach de l'année.
    if (b.resultat === 'Champion' || coy === equipeId) continue;
    // Jugé en proportion de l'objectif : à 80 % des victoires attendues, c'est acceptable. Un top club aux
    // grosses attentes qui rate nettement peut virer son coach ; un club moyen laisse une seconde chance.
    const ratio = b.attendu > 0 ? b.v / b.attendu : 1;
    const matchs = Math.max(1, b.v + b.d);
    const topClub = b.attendu / matchs >= 0.6;
    const ici = c.saisons.filter((s) => s.equipeId === equipeId);
    const ratees = ici.slice(-3).filter((s) => s.resultat === 'Pas de playoffs' || s.resultat === 'Éliminé au play-in').length;
    let p = ratio >= 0.8 ? 0.008 : ratio >= 0.6 ? 0.03 + (topClub ? 0.2 : 0) : 0.1 + (topClub ? 0.35 : 0.05);
    if (ratees >= 3 && ratio < 0.95) p += 0.15; // rien ne se construit depuis trois saisons
    if (ici.length <= 1) p *= topClub ? 0.6 : 0.35; // on laisse du temps à un nouveau coach
    if (ici.length >= 1 && ['Finale', 'Finale de conférence'].includes(b.resultat)) p *= 0.3;
    if (rng.chance(p)) vacants.push({ equipeId, parti: c, raison: 'licenciement' });
  }

  for (const x of vacants) {
    const c = x.parti;
    c.equipeId = null;
    delete reg.parEquipe[x.equipeId];
    if (x.raison === 'retraite') c.retraite = ligue.saison;
    else {
      c.licenciements++;
      c.sansPoste = 0;
    }
  }

  // Les postes vacants : un coach expérimenté libre, ou un jeune assistant qui monte.
  for (const x of vacants) {
    const libres = Object.values(reg.coachs).filter((c) => c.equipeId === null && c.retraite === undefined && c !== x.parti && c.age < 72);
    const espoirs = [nouveauCoach(reg, rng, {}), nouveauCoach(reg, rng, {})];
    const candidats = [...libres, ...espoirs];
    const score = (c: CoachIA) => niveauCoach(c) + bilanCarriere(c).titres * 2 + Math.min(8, bilanCarriere(c).saisons) * 0.4 + (c.ancienJoueur ? 1.5 : 0) + rng.normale(0, 4);
    const choisi = candidats.map((c) => ({ c, s: score(c) })).sort((a, b) => b.s - a.s)[0].c;
    for (const e of espoirs) if (e !== choisi) delete reg.coachs[e.id];
    choisi.equipeId = x.equipeId;
    delete choisi.sansPoste;
    reg.parEquipe[x.equipeId] = choisi.id;
    const m: MouvementCoach = { saison: ligue.saison, equipeId: x.equipeId, parti: x.parti.nom, arrive: choisi.nom, raison: x.raison };
    mouvements.push(m);
    const equipe = ligue.equipes.find((e) => e.id === x.equipeId)!;
    const nomEq = `${equipe.ville} ${equipe.nom}`;
    publier(ligue, {
      type: 'transaction',
      titre:
        x.raison === 'retraite'
          ? `${x.parti.nom} prend sa retraite, ${choisi.nom} lui succède à ${equipe.ville}`
          : `${nomEq} : ${x.parti.nom} limogé, ${choisi.nom} nommé`,
      texte:
        (x.raison === 'retraite'
          ? `Après ${bilanCarriere(x.parti).saisons} saisons sur un banc (${resumeCoach(x.parti)}), ${x.parti.nom} raccroche.`
          : `La direction n'a pas digéré la saison (${c0bilan(x.parti, ligue.saison)}). `) +
        ` ${choisi.nom} (${choisi.age} ans) ${bilanCarriere(choisi).saisons ? `arrive avec ${resumeCoach(choisi)}.` : 'découvre un poste de head coach.'}`,
      equipes: [x.equipeId],
      joueurs: [],
      importance: 2,
    });
  }
  reg.mouvements = [...reg.mouvements, ...mouvements].slice(-120);
  return mouvements;
}

function c0bilan(c: CoachIA, saison: number): string {
  const s = c.saisons.find((x) => x.saison === saison);
  return s ? `${s.v}-${s.d}, ${s.resultat.toLowerCase()}` : 'bilan décevant';
}

/**
 * Intersaison : les coachs vieillissent et évoluent ; les coachs libres depuis trop longtemps raccrochent ;
 * le Hall of Fame des coachs élit ses nouveaux membres (2 au plus par an).
 */
export function intersaisonCoachs(ligue: Ligue): CoachHof[] {
  const reg = registreCoachs(ligue);
  const rng = new Aleatoire((hacher('coachs-ete' + ligue.saison) ^ ligue.graine) >>> 0);
  for (const c of Object.values(reg.coachs)) {
    if (c.retraite !== undefined) continue;
    c.age++;
    // L'expérience fait progresser les jeunes coachs, l'âge use les plus vieux.
    const delta = c.age < 50 ? rng.entre(0, 1.5) : c.age > 64 ? -rng.entre(0, 1.5) : rng.entre(-0.5, 0.7);
    for (const k of Object.keys(c.attributs) as AttributIA[]) c.attributs[k] = Math.round(clamp(c.attributs[k] + delta + rng.normale(0, 0.6), 40, 88));
    if (c.equipeId === null) {
      c.sansPoste = (c.sansPoste ?? 0) + 1;
      if (c.sansPoste >= (c.ancienJoueur ? 6 : 3) || c.age >= 72) c.retraite = ligue.saison - 1;
    }
  }
  const dejaHof = new Set(reg.hof.map((h) => h.coachId));
  const eligibles = Object.values(reg.coachs)
    .filter((c) => c.retraite !== undefined && !dejaHof.has(c.id) && ligue.saison - c.retraite >= 1)
    .map((c) => ({ c, s: scoreHofCoach(c) }))
    .sort((a, b) => b.s - a.s);
  const elus: CoachHof[] = [];
  for (const { c, s } of eligibles) {
    if (s < SEUIL_HOF_COACH || elus.length >= 2) break;
    const parEquipe: Record<string, number> = {};
    for (const x of c.saisons) parEquipe[x.equipeId] = (parEquipe[x.equipeId] ?? 0) + 1;
    const equipeId = Object.entries(parEquipe).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
    const h: CoachHof = { saison: ligue.saison, coachId: c.id, nom: c.nom, equipeId, resume: resumeCoach(c) };
    reg.hof.push(h);
    elus.push(h);
    publier(ligue, {
      type: 'evenement',
      titre: `Hall of Fame : ${c.nom} intronisé chez les coachs`,
      texte: `Une carrière saluée par ses pairs : ${h.resume}.`,
      equipes: equipeId ? [equipeId] : [],
      joueurs: [],
      importance: 2,
    });
  }
  for (const { c, s } of eligibles) {
    // Les retraités qui n'entrent pas au Hall of Fame sont oubliés (la sauvegarde ne gonfle pas).
    if (s < SEUIL_HOF_COACH) delete reg.coachs[c.id];
  }
  return elus;
}

/** Un ancien joueur se lance comme head coach : il entre dans le vivier des coachs libres. */
export function ajouterCoachLibre(ligue: Ligue, o: { nom: string; age: number; moyenne: number; ancienJoueur: string }): CoachIA {
  const reg = registreCoachs(ligue);
  const rng = new Aleatoire((hacher('excoach' + o.ancienJoueur + ligue.saison) ^ ligue.graine) >>> 0);
  const c = nouveauCoach(reg, rng, { nom: o.nom, age: o.age, moyenne: o.moyenne });
  c.ancienJoueur = o.ancienJoueur;
  return c;
}
