// Maillots retirés : chaque club a sa bannière au plafond de sa salle (les vrais maillots retirés avant 2026-27,
// puis ceux de la partie). Quand un joueur prend sa retraite, chaque club où il a marqué l'histoire
// (saisons, titres, MVP, All-Star) peut retirer son numéro, avec une cérémonie pour les grands.
// Pour ton club, c'est toi qui décides.

import reels from '../data/maillots_retires.json';
import { publier } from './actualites';
import { notifier } from './notifications';
import { resumeCarriere } from './reconversion';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import type { Retraite } from './intersaison';
import type { Conference, Joueur } from './types';

export interface MaillotRetire {
  equipeId: string;
  numero: string;
  nom: string;
  joueurId?: string;
  /** saison de la cérémonie (absent pour un maillot retiré avant la partie) */
  saison?: number;
  reel?: boolean;
  resume?: string;
  /** ce qu'il a fait avec ce club */
  bilanClub?: string;
  ceremonie?: { jour: number; discours: string[]; spectateurs?: number };
}

export interface CeremoniePrevue {
  equipeId: string;
  joueurId: string;
  nom: string;
  numero: string;
  resume: string;
  bilanClub: string;
  saison: number;
  jour: number;
}

export interface EtatMaillots {
  retires: MaillotRetire[];
  prevues: CeremoniePrevue[];
  /** joueurs que ton club pourrait honorer (tu décides), et ceux que tu as écartés */
  ecartes: string[];
}

const REELS = reels as unknown as Record<string, [string, string][]>;

/** Numéros connus des légendes encore en activité (sinon un numéro stable tiré pour chaque joueur). */
const NUMEROS: Record<string, string> = {
  'lebrun-jaymes': '23',
  'stefan-kurry': '30',
  'kevyn-durrant': '35',
  'yannis-antetokoumbo': '34',
  'nikolai-jokovic': '15',
  'shay-gilgeous-alexandar': '2',
  'luka-donchic': '77',
  'joel-embid': '21',
  'jayson-tatem': '0',
  'viktor-wembanyamo': '1',
  'antony-edwardz': '5',
  'devyn-bouker': '1',
  'jalen-brunsen': '11',
  'damien-lilard': '0',
  'klay-tompson': '11',
  'draymon-greene': '23',
  'chris-paul': '3',
  'russell-westbrook': '0',
  'jaymes-hardin': '13',
  'kawi-leonhard': '2',
  'kyle-lowry': '7',
  'mike-connely': '11',
  'al-horforde': '42',
  'jimmie-buttler': '22',
  'paul-georges': '13',
  'antony-davies': '3',
  'donovan-mitchel': '45',
  'trey-younge': '11',
  'ja-moranth': '12',
  'zion-williamsen': '1',
  'tyrese-halliburton': '0',
  'jaylon-browne': '7',
  'bam-adebayou': '13',
  'karl-antony-townes': '32',
  'kyrie-irvin': '11',
  'deaaron-fox': '4',
};

/** Ce que chaque club fait de ses légendes actuelles quand elles raccrochent (club → numéro). */
const LEGENDES: Record<string, string[]> = {
  'lebrun-jaymes': ['CLE', 'LAL', 'MIA'],
  'stefan-kurry': ['GSW'],
  'kevyn-durrant': ['OKC', 'GSW'],
  'russell-westbrook': ['OKC'],
  'jaymes-hardin': ['HOU'],
  'chris-paul': ['NOP'],
  'klay-tompson': ['GSW'],
  'draymon-greene': ['GSW'],
  'kyle-lowry': ['TOR'],
  'mike-connely': ['MEM'],
  'damien-lilard': ['POR'],
  'yannis-antetokoumbo': ['MIL'],
  'nikolai-jokovic': ['DEN'],
  'kawi-leonhard': ['SAS'],
  'al-horforde': ['ATL'],
};

const COURANTS = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '7',
  '8',
  '9',
  '10',
  '11',
  '12',
  '13',
  '14',
  '15',
  '17',
  '20',
  '21',
  '22',
  '23',
  '24',
  '25',
  '30',
  '31',
  '32',
  '33',
  '34',
  '35',
  '41',
  '44',
];

/** Numéro de maillot d'un joueur (stable dans la partie). */
export function numeroMaillot(j: Pick<Joueur, 'id'>): string {
  return NUMEROS[j.id] ?? COURANTS[hacher('numero' + j.id) % COURANTS.length];
}

function etat(ligue: Ligue): EtatMaillots {
  return (ligue.maillots ??= { retires: [], prevues: [], ecartes: [] });
}

/** Maillots retirés d'un club : les vrais (avant la partie) puis ceux de la partie. */
export function maillotsRetires(ligue: Ligue, equipeId: string): MaillotRetire[] {
  const avant = (REELS[equipeId] ?? []).map(([numero, nom]) => ({ equipeId, numero, nom, reel: true }));
  const partie = (ligue.maillots?.retires ?? []).filter((m) => m.equipeId === equipeId);
  return [...avant, ...partie];
}

export function ceremoniesPrevues(ligue: Ligue, equipeId?: string): CeremoniePrevue[] {
  return (ligue.maillots?.prevues ?? []).filter((c) => !equipeId || c.equipeId === equipeId);
}

/** Ce qu'un joueur a fait avec un club pendant la partie : saisons, points, titres, MVP, All-Star. */
export function bilanAvecClub(
  ligue: Ligue,
  joueurId: string,
  equipeId: string,
): { saisons: number; pts: number; titres: number; mvp: number; allStar: number; texte: string; score: number } {
  const lignes = (ligue.carrieres?.[joueurId] ?? []).filter((l) => l.equipeId === equipeId && l.mj >= 15);
  const saisonsSet = new Set(lignes.map((l) => l.saison));
  const pts = Math.round(lignes.reduce((s, l) => s + l.pts * l.mj, 0));
  const titres = ligue.palmares.filter((p) => p.champion === equipeId && saisonsSet.has(p.saison)).length;
  const mvp = (ligue.awards ?? []).filter((a) => a.type === 'mvp' && a.votes[0]?.id === joueurId && saisonsSet.has(a.saison)).length;
  const allStar = (ligue.allStar ?? []).filter(
    (a) =>
      saisonsSet.has(a.saison) &&
      (['Est', 'Ouest'] as Conference[]).some((c) => a.selections[c].titulaires.includes(joueurId) || a.selections[c].remplacants.includes(joueurId)),
  ).length;
  const morceaux = [`${saisonsSet.size} saison${saisonsSet.size > 1 ? 's' : ''}`, `${pts.toLocaleString('fr-FR')} points`];
  if (titres) morceaux.push(`${titres}× champion`);
  if (mvp) morceaux.push(`${mvp}× MVP`);
  if (allStar) morceaux.push(`${allStar}× All-Star`);
  const score = saisonsSet.size + titres * 4 + mvp * 6 + allStar * 1.5 + pts / 4000;
  return { saisons: saisonsSet.size, pts, titres, mvp, allStar, texte: morceaux.join(', '), score };
}

/** Seuil pour qu'un club de l'IA retire un maillot (une vraie figure du club). */
export const SEUIL_MAILLOT = 15;

function dejaRetire(ligue: Ligue, equipeId: string, joueurId: string): boolean {
  return (
    (ligue.maillots?.retires ?? []).some((m) => m.equipeId === equipeId && m.joueurId === joueurId) ||
    (ligue.maillots?.prevues ?? []).some((c) => c.equipeId === equipeId && c.joueurId === joueurId)
  );
}

/** Retraites de l'été : les clubs de l'IA programment les cérémonies de leurs légendes pour la saison qui vient. */
export function maillotsApresRetraites(ligue: Ligue, liste: Retraite[], joueurs: Record<string, Joueur>): void {
  const e = etat(ligue);
  const avant = e.prevues.length;
  for (const r of liste) {
    const j = joueurs[r.joueurId];
    if (!j) continue;
    const rng = new Aleatoire((hacher('maillot' + j.id) ^ ligue.graine) >>> 0);
    const resume = resumeCarriere(ligue, j).texte;
    for (const eq of ligue.equipes) {
      if (eq.id === ligue.equipeJoueur || dejaRetire(ligue, eq.id, j.id)) continue;
      const b = bilanAvecClub(ligue, j.id, eq.id);
      const legende = LEGENDES[j.id]?.includes(eq.id);
      if (!legende && b.score < SEUIL_MAILLOT) continue;
      e.prevues.push({
        equipeId: eq.id,
        joueurId: j.id,
        nom: j.nom,
        numero: numeroMaillot(j),
        resume,
        bilanClub: b.saisons ? b.texte : 'Une légende du club',
        saison: r.saison + 1,
        jour: rng.entier(15, 120),
      });
    }
  }
  // Les cérémonies de la saison prochaine sont annoncées tout de suite.
  const nouvelles = e.prevues.slice(avant);
  if (nouvelles.length) {
    const nomEq = (id: string) => ligue.equipes.find((x) => x.id === id)?.nom ?? id;
    publier(ligue, {
      type: 'article',
      titre:
        nouvelles.length === 1
          ? `Les ${nomEq(nouvelles[0].equipeId)} retireront le n°${nouvelles[0].numero} de ${nouvelles[0].nom}`
          : `Maillots retirés : ${nouvelles.length} cérémonies programmées la saison prochaine`,
      texte: `Les clubs honorent leurs légendes : ${nouvelles.map((c) => `${c.nom} (n°${c.numero}, ${nomEq(c.equipeId)})`).join(', ')}. Les bannières monteront au plafond lors d'un match à domicile.`,
      corps: nouvelles.map((c) => `${nomEq(c.equipeId)} : le n°${c.numero} de ${c.nom}. Avec le club : ${c.bilanClub}. Carrière : ${c.resume}.`),
      equipes: [...new Set(nouvelles.map((c) => c.equipeId))],
      joueurs: [],
      importance: nouvelles.some((c) => /MVP|champion|All-Star/.test(c.resume)) ? 3 : 2,
    });
  }
  // Ton club : c'est toi qui décides, un message te prévient.
  const candidats = candidatsMaillot(ligue).filter((c) => liste.some((r) => r.joueurId === c.joueurId));
  if (candidats.length)
    notifier(ligue, {
      cat: 'direction',
      titre: `Retirer un maillot ? ${candidats.map((c) => c.nom).join(', ')}`,
      texte: `${candidats.map((c) => `${c.nom} (${c.bilanClub} chez toi)`).join(', ')} ${candidats.length > 1 ? 'prennent' : 'prend'} sa retraite. Tu peux retirer son numéro, avec ou sans cérémonie, dans Mon équipe › Club.`,
      page: 'equipe',
      onglet: 'club',
    });
}

/** Les joueurs que ton club pourrait honorer : légendes du club, ou au moins 3 saisons marquantes chez toi. */
export function candidatsMaillot(
  ligue: Ligue,
): { joueurId: string; nom: string; numero: string; resume: string; bilanClub: string; score: number; legende: boolean }[] {
  const moi = ligue.equipeJoueur;
  const ecartes = new Set(ligue.maillots?.ecartes ?? []);
  const out: ReturnType<typeof candidatsMaillot> = [];
  for (const r of ligue.retraites) {
    if (ecartes.has(r.joueurId) || dejaRetire(ligue, moi, r.joueurId) || out.some((x) => x.joueurId === r.joueurId)) continue;
    const b = bilanAvecClub(ligue, r.joueurId, moi);
    const legende = !!LEGENDES[r.joueurId]?.includes(moi);
    if (!legende && (b.saisons < 3 || b.score < SEUIL_MAILLOT * 0.5)) continue;
    const rc = ligue.reconversions?.[r.joueurId];
    out.push({
      joueurId: r.joueurId,
      nom: r.nom,
      numero: numeroMaillot({ id: r.joueurId }),
      resume: rc?.resume ?? `retraité à ${r.age} ans`,
      bilanClub: b.saisons ? b.texte : 'Une légende du club',
      score: b.score,
      legende,
    });
  }
  return out.sort((a, b) => Number(b.legende) - Number(a.legende) || b.score - a.score);
}

/** Tu retires un maillot : tout de suite, ou avec une cérémonie lors du prochain match à domicile. */
export function retirerMaillot(ligue: Ligue, joueurId: string, avecCeremonie: boolean): string {
  const c = candidatsMaillot(ligue).find((x) => x.joueurId === joueurId);
  if (!c) return 'Ce joueur ne peut pas être honoré.';
  const moi = ligue.equipeJoueur;
  if (!avecCeremonie) {
    const m: MaillotRetire = { equipeId: moi, numero: c.numero, nom: c.nom, joueurId, saison: ligue.saison, resume: c.resume, bilanClub: c.bilanClub };
    etat(ligue).retires.push(m);
    annoncer(ligue, m, false);
    if (ligue.coach) ligue.coach.popularite = Math.min(100, ligue.coach.popularite + 1);
    return `Le n°${c.numero} de ${c.nom} est retiré.`;
  }
  const prochain = ligue.calendrier.filter((x) => x.domicile === moi && x.jour >= ligue.jour && !ligue.resultats[x.id]).sort((a, b) => a.jour - b.jour)[0];
  const enSaison = ligue.phase === 'saison' || ligue.phase === 'playoffs' || ligue.phase === 'playin';
  etat(ligue).prevues.push({
    equipeId: moi,
    joueurId,
    nom: c.nom,
    numero: c.numero,
    resume: c.resume,
    bilanClub: c.bilanClub,
    saison: enSaison && prochain ? ligue.saison : ligue.phase === 'intersaison' ? ligue.saison : ligue.saison + 1,
    jour: enSaison && prochain ? prochain.jour : 12,
  });
  return enSaison && prochain ? `Cérémonie prévue lors du prochain match à domicile.` : 'Cérémonie prévue au début de la saison prochaine, à domicile.';
}

export function ecarterCandidat(ligue: Ligue, joueurId: string): void {
  etat(ligue).ecartes.push(joueurId);
}

function discours(ligue: Ligue, c: CeremoniePrevue): string[] {
  const eq = ligue.equipes.find((x) => x.id === c.equipeId)!;
  const rng = new Aleatoire(hacher('discours' + c.joueurId + c.equipeId));
  const ouverture = [
    `La salle est plongée dans le noir. Sur l’écran géant défilent les plus grands moments de ${c.nom} sous le maillot des ${eq.nom}.`,
    `Les lumières s’éteignent, la foule se lève. Une vidéo hommage retrace la carrière de ${c.nom}.`,
  ][rng.entier(0, 1)];
  const anciens = [
    'Ses anciens coéquipiers sont là, au bord du terrain.',
    'Sa famille est au premier rang, ses anciens coachs aussi.',
    'D’anciens adversaires sont venus saluer un grand du jeu.',
  ][rng.entier(0, 2)];
  const mots = [
    `« Cette ville m’a tout donné. Ce numéro ${c.numero}, c’est le vôtre aussi. »`,
    `« Je n’ai jamais joué pour moi. J’ai joué pour ce maillot et pour vous. »`,
    `« Voir mon nom là-haut, à côté des légendes… je n’ai pas de mots. Merci. »`,
  ][rng.entier(0, 2)];
  return [
    ouverture,
    `${c.bilanClub} avec le club. ${c.resume.charAt(0).toUpperCase() + c.resume.slice(1)}.`,
    anciens,
    `Au micro, ému : ${mots}`,
    `La bannière n°${c.numero} monte lentement vers le plafond, sous une ovation de plusieurs minutes. Plus personne ne portera ce numéro chez les ${eq.nom}.`,
  ];
}

function annoncer(ligue: Ligue, m: MaillotRetire, ceremonie: boolean): void {
  const eq = ligue.equipes.find((x) => x.id === m.equipeId)!;
  publier(ligue, {
    type: 'article',
    titre: ceremonie ? `Cérémonie : le n°${m.numero} de ${m.nom} rejoint le plafond des ${eq.nom}` : `Les ${eq.nom} retirent le n°${m.numero} de ${m.nom}`,
    texte: ceremonie
      ? `Soirée d’émotion : ${eq.ville} a rendu hommage à ${m.nom} (${m.bilanClub}). Son maillot ne sera plus jamais porté.`
      : `Le club honore ${m.nom} (${m.bilanClub}). Personne ne portera plus le n°${m.numero}.`,
    corps: m.ceremonie?.discours,
    equipes: [m.equipeId],
    joueurs: [],
    importance: m.resume?.includes('MVP') || m.resume?.includes('champion') ? 3 : 2,
  });
}

/** Chaque jour : les cérémonies prévues ce jour-là (avant le match à domicile du club). */
export function journeeMaillots(ligue: Ligue): void {
  const e = ligue.maillots;
  if (!e?.prevues.length) return;
  const restantes: CeremoniePrevue[] = [];
  for (const c of e.prevues) {
    if (c.saison > ligue.saison || (c.saison === ligue.saison && c.jour > ligue.jour)) {
      restantes.push(c);
      continue;
    }
    const m: MaillotRetire = {
      equipeId: c.equipeId,
      numero: c.numero,
      nom: c.nom,
      joueurId: c.joueurId,
      saison: ligue.saison,
      resume: c.resume,
      bilanClub: c.bilanClub,
      ceremonie: { jour: ligue.jour, discours: discours(ligue, c) },
    };
    e.retires.push(m);
    annoncer(ligue, m, true);
    if (c.equipeId === ligue.equipeJoueur && ligue.coach) ligue.coach.popularite = Math.min(100, ligue.coach.popularite + 3);
  }
  e.prevues = restantes;
}

// ————————————————————————————————————————— Numéros des joueurs —————————————————————————————————————————

/** Tous les numéros possibles en NBA : 0 à 99, plus 00. */
export const TOUS_NUMEROS = ['0', '00', ...Array.from({ length: 99 }, (_, i) => String(i + 1))];

/** Numéros qu'un club ne peut plus donner : ses maillots retirés, et le 6 de Bill Russel (toute la ligue). */
export function numerosRetiresClub(ligue: Ligue, equipeId: string): Map<string, string> {
  const m = new Map<string, string>([['6', 'Bill Russel (toute la ligue)']]);
  for (const x of maillotsRetires(ligue, equipeId)) m.set(x.numero, x.nom);
  return m;
}

/** Numéro porté par un joueur. */
export function numeroDe(j: Pick<Joueur, 'id' | 'numero'>): string {
  return j.numero ?? numeroMaillot(j);
}

/**
 * Chaque joueur a un numéro unique dans son club, jamais un numéro retiré. Celui qui arrive garde le sien s'il est libre ;
 * sinon (déjà pris par un coéquipier mieux installé, ou retiré) il en prend un autre.
 */
export function attribuerNumeros(ligue: Ligue): void {
  const parEquipe = new Map<string, Joueur[]>();
  for (const j of Object.values(ligue.joueurs)) {
    if (!j.equipeId || j.equipeId === 'FA') {
      j.numero ??= numeroMaillot(j);
      continue;
    }
    const l = parEquipe.get(j.equipeId) ?? [];
    l.push(j);
    parEquipe.set(j.equipeId, l);
  }
  for (const [equipeId, joueurs] of parEquipe) {
    const retires = numerosRetiresClub(ligue, equipeId);
    const pris = new Set<string>();
    // Ceux qui ont déjà un numéro le gardent en priorité (choisi à la main, puis les mieux notés).
    const ordre = [...joueurs].sort(
      (a, b) => Number(!!b.numeroChoisi) - Number(!!a.numeroChoisi) || Number(!!b.numero) - Number(!!a.numero) || b.general - a.general,
    );
    for (const j of ordre) {
      const voulu = j.numero ?? numeroMaillot(j);
      if (!pris.has(voulu) && !retires.has(voulu)) {
        j.numero = voulu;
        pris.add(voulu);
        continue;
      }
      const depart = hacher('numero2' + j.id + equipeId) % COURANTS.length;
      const rotation = [...COURANTS.slice(depart), ...COURANTS.slice(0, depart), ...TOUS_NUMEROS.filter((n) => !COURANTS.includes(n))];
      const choisi = rotation.find((n) => !pris.has(n) && !retires.has(n))!;
      j.numero = choisi;
      delete j.numeroChoisi;
      pris.add(choisi);
    }
  }
}

export type EtatNumero = { numero: string; etat: 'libre' | 'pris' | 'retire' | 'actuel'; par?: string };

/** Les numéros pour un joueur de ton club : libres, pris (par qui), retirés (pour qui). */
export function numerosPourJoueur(ligue: Ligue, joueurId: string): EtatNumero[] {
  const j = ligue.joueurs[joueurId];
  if (!j) return [];
  const retires = numerosRetiresClub(ligue, j.equipeId);
  const coequipiers = new Map(
    Object.values(ligue.joueurs)
      .filter((x) => x.equipeId === j.equipeId && x.id !== j.id)
      .map((x) => [numeroDe(x), x.nom]),
  );
  return TOUS_NUMEROS.map((numero) =>
    numero === numeroDe(j)
      ? { numero, etat: 'actuel' as const }
      : retires.has(numero)
        ? { numero, etat: 'retire' as const, par: retires.get(numero) }
        : coequipiers.has(numero)
          ? { numero, etat: 'pris' as const, par: coequipiers.get(numero) }
          : { numero, etat: 'libre' as const },
  );
}

/** Tu changes le numéro d'un de tes joueurs (seulement pour un numéro libre). */
export function changerNumero(ligue: Ligue, joueurId: string, numero: string): string | null {
  const j = ligue.joueurs[joueurId];
  if (!j || j.equipeId !== ligue.equipeJoueur) return 'Tu ne peux changer que les numéros de tes joueurs.';
  const e = numerosPourJoueur(ligue, joueurId).find((x) => x.numero === numero);
  if (!e) return 'Numéro invalide.';
  if (e.etat === 'retire') return `Le n°${numero} est retiré (${e.par}).`;
  if (e.etat === 'pris') return `Le n°${numero} est déjà porté par ${e.par}.`;
  j.numero = numero;
  j.numeroChoisi = true;
  return null;
}
