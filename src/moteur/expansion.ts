// Expansion (cahier des charges, sections 2 et 13) : Las Vegas (nom, couleurs et symbole créés par toi) et
// Seattle SuperSonics rejoignent la ligue en 2027 ou 2028. Conférences 16-16 : les deux nouvelles vont à l'Ouest,
// Memphis ou Minnesota passe à l'Est. Draft d'expansion : chaque équipe protège 8 joueurs, puis les nouvelles
// franchises choisissent à tour de rôle dans le reste (14 joueurs chacune, au plus un joueur par équipe).

import { initialiserChoix, statutEquipe, valeurJoueur } from './trades';
import { noter, posteFaible } from './intersaison';
import { Aleatoire, hacher } from './rng';
import type { Ligue } from './saison';
import type { Equipe, Joueur } from './types';

export const PROTEGES = 8;
export const CHOIX_PAR_EQUIPE = 14;
export const NOUVELLES = ['SEA', 'LVG'] as const;

export interface IdentiteVegas {
  nom: string;
  couleurs: [string, string];
  /** symbole affiché dans la pastille du logo (emoji ou initiales) */
  symbole: string;
}

export const VEGAS_PAR_DEFAUT: IdentiteVegas = { nom: 'Scorpions', couleurs: ['#111111', '#C9A227'], symbole: '🦂' };

export interface OptionsExpansion {
  /** première saison avec 32 équipes : 2027 (dès le départ) ou 2028 (après une saison à 30) */
  annee: number;
  versEst: 'MEM' | 'MIN';
  vegas: IdentiteVegas;
}

export interface ChoixExpansion {
  equipeId: string;
  joueurId: string;
  depuis: string;
}

export interface EtatExpansion {
  options: OptionsExpansion;
  /** true une fois les deux franchises dans la ligue */
  active: boolean;
  /** draft d'expansion terminée */
  terminee: boolean;
  protections: Record<string, string[]>;
  /** ordre des choix (alternés) */
  ordre: string[];
  choix: ChoixExpansion[];
}

export function equipesExpansion(v: IdentiteVegas): Equipe[] {
  return [
    { id: 'SEA', ville: 'Seattle', nom: 'SuperSonics', conference: 'Ouest', division: 'Pacifique', couleurs: ['#00653A', '#FFC200'], expansion: true },
    {
      id: 'LVG',
      ville: 'Las Vegas',
      nom: v.nom.trim() || VEGAS_PAR_DEFAUT.nom,
      conference: 'Ouest',
      division: 'Désert',
      couleurs: v.couleurs,
      expansion: true,
      symbole: v.symbole,
    },
  ];
}

/** Conférences 16-16, 4 divisions de 4. */
export function realigner(equipes: Equipe[], versEst: 'MEM' | 'MIN'): void {
  const divisions: Record<string, [Equipe['conference'], string]> = {};
  const placer = (conf: Equipe['conference'], div: string, ids: string[]) => ids.forEach((id) => (divisions[id] = [conf, div]));
  placer('Est', 'Atlantique', ['BOS', 'NYK', 'BKN', 'TOR']);
  placer('Ouest', 'Pacifique', ['GSW', 'SAC', 'SEA', 'POR']);
  placer('Ouest', 'Désert', ['LAL', 'LAC', 'PHX', 'LVG']);
  if (versEst === 'MIN') {
    placer('Est', 'Centre-Est', ['PHI', 'WAS', 'CLE', 'DET']);
    placer('Est', 'Central', ['CHI', 'MIL', 'IND', 'MIN']);
    placer('Est', 'Sud-Est', ['ATL', 'CHA', 'MIA', 'ORL']);
    placer('Ouest', 'Nord-Ouest', ['DEN', 'UTA', 'OKC', 'MEM']);
    placer('Ouest', 'Sud-Ouest', ['DAL', 'HOU', 'SAS', 'NOP']);
  } else {
    placer('Est', 'Centre-Est', ['PHI', 'WAS', 'CLE', 'CHA']);
    placer('Est', 'Central', ['CHI', 'MIL', 'IND', 'DET']);
    placer('Est', 'Sud-Est', ['ATL', 'MIA', 'ORL', 'MEM']);
    placer('Ouest', 'Nord-Ouest', ['DEN', 'UTA', 'OKC', 'MIN']);
    placer('Ouest', 'Sud-Ouest', ['DAL', 'HOU', 'SAS', 'NOP']);
  }
  for (const e of equipes) {
    const d = divisions[e.id];
    if (d) [e.conference, e.division] = d;
  }
}

/** Les deux franchises entrent dans la ligue (équipes, conférences, choix de draft) ; la draft d'expansion s'ouvre. */
export function activerExpansion(ligue: Ligue): void {
  const ex = ligue.expansion;
  if (!ex || ex.active) return;
  for (const e of equipesExpansion(ex.options.vegas)) if (!ligue.equipes.some((x) => x.id === e.id)) ligue.equipes.push(e);
  realigner(ligue.equipes, ex.options.versEst);
  initialiserChoix(ligue);
  ex.active = true;
  const rng = new Aleatoire((hacher('expansion') ^ ligue.graine) >>> 0);
  const premier = rng.chance(0.5) ? 0 : 1; // pile ou face pour le premier choix
  ex.ordre = Array.from({ length: CHOIX_PAR_EQUIPE * 2 }, (_, i) => NOUVELLES[(i + premier) % 2]);
  for (const e of ligue.equipes) if (!e.expansion) ex.protections[e.id] ??= protectionAuto(ligue, e.id);
}

const standard = (j: Joueur) => j.contrat?.type !== 'twoWay';

/** Joueurs exposés possibles d'une équipe (contrat standard, hors rookies de la dernière draft). */
function exposables(ligue: Ligue, equipeId: string): Joueur[] {
  return Object.values(ligue.joueurs).filter((j) => j.equipeId === equipeId && standard(j) && !(j.genere && (j.classe ?? 0) >= ligue.saison - 1));
}

/** Protection de l'IA (et proposition pour toi) : les 8 joueurs qui ont le plus de valeur pour le club. */
export function protectionAuto(ligue: Ligue, equipeId: string): string[] {
  const statut = statutEquipe(ligue, equipeId);
  return exposables(ligue, equipeId)
    .sort((a, b) => valeurJoueur(ligue, b, statut) - valeurJoueur(ligue, a, statut))
    .slice(0, PROTEGES)
    .map((j) => j.id);
}

export function changerProtection(ligue: Ligue, joueurId: string): string | null {
  const ex = ligue.expansion;
  if (!ex || ex.choix.length) return 'La draft d’expansion a commencé : les protections sont figées.';
  const l = ex.protections[ligue.equipeJoueur] ?? [];
  if (l.includes(joueurId)) ex.protections[ligue.equipeJoueur] = l.filter((x) => x !== joueurId);
  else if (l.length >= PROTEGES) return `Tu ne peux protéger que ${PROTEGES} joueurs.`;
  else ex.protections[ligue.equipeJoueur] = [...l, joueurId];
  return null;
}

/** Joueurs encore disponibles : non protégés, d'une équipe qui n'a encore perdu personne. */
export function disponiblesExpansion(ligue: Ligue): Joueur[] {
  const ex = ligue.expansion;
  if (!ex) return [];
  const touchees = new Set(ex.choix.map((c) => c.depuis));
  return ligue.equipes
    .filter((e) => !e.expansion && !touchees.has(e.id))
    .flatMap((e) => exposables(ligue, e.id).filter((j) => !(ex.protections[e.id] ?? []).includes(j.id)));
}

export function equipeAuChoix(ligue: Ligue): string | null {
  const ex = ligue.expansion;
  if (!ex || !ex.active || ex.terminee) return null;
  return ex.ordre[ex.choix.length] ?? null;
}

/** Choix d'une franchise d'expansion. */
export function choisirExpansion(ligue: Ligue, joueurId: string): void {
  const ex = ligue.expansion!;
  const equipeId = equipeAuChoix(ligue);
  const j = ligue.joueurs[joueurId];
  if (!equipeId || !j || !disponiblesExpansion(ligue).some((x) => x.id === joueurId)) throw new Error('Choix impossible.');
  ex.choix.push({ equipeId, joueurId, depuis: j.equipeId });
  const ancienne = ligue.equipes.find((e) => e.id === j.equipeId)!;
  const nouvelle = ligue.equipes.find((e) => e.id === equipeId)!;
  noter(ligue, {
    type: 'expansion',
    joueurId,
    nom: j.nom,
    equipeId,
    texte: `Draft d'expansion : les ${nouvelle.nom} prennent ${j.nom} aux ${ancienne.nom}.`,
  });
  j.equipeId = equipeId;
  j.moral = 55;
  if (ex.choix.length >= ex.ordre.length) ex.terminee = true;
}

/** Choix de l'IA : la meilleure valeur pour une jeune franchise, avec un bonus au poste qui manque. */
export function choixIAExpansion(ligue: Ligue, equipeId: string): string {
  const effectif = Object.values(ligue.joueurs).filter((j) => j.equipeId === equipeId);
  const besoin = posteFaible(effectif);
  const dispo = disponiblesExpansion(ligue);
  const score = (j: Joueur) => valeurJoueur(ligue, j, 'reconstruction') * (j.poste === besoin ? 1.15 : 1);
  return dispo.sort((a, b) => score(b) - score(a))[0].id;
}

/** L'IA choisit jusqu'à ton tour (ou jusqu'au bout si `toutes`). */
export function avancerExpansion(ligue: Ligue, toutes = false): void {
  for (;;) {
    const e = equipeAuChoix(ligue);
    if (!e || (e === ligue.equipeJoueur && !toutes)) return;
    if (!disponiblesExpansion(ligue).length) {
      ligue.expansion!.terminee = true;
      return;
    }
    choisirExpansion(ligue, choixIAExpansion(ligue, e));
  }
}

export function expansionEnAttente(ligue: Ligue): boolean {
  return !!ligue.expansion?.active && !ligue.expansion.terminee;
}
