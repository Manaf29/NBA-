// Profil de jeu (archétype) et description de chaque joueur, déduits de ses attributs et de son rôle.

import { ATTRIBUTS } from './notes';
import type { CleAttribut, Joueur } from './types';

export type Style = 'Offensif' | 'Défensif' | 'Équilibré';

export interface ProfilJoueur {
  archetype: string;
  style: Style;
  /** Étiquettes courtes : Playmaker, Rebondeur, Shooteur… */
  etiquettes: string[];
  description: string;
  pointsForts: string[];
  pointsFaibles: string[];
}

/** Liste des archétypes proposés dans l'éditeur. */
export const ARCHETYPES = [
  'Meneur organisateur',
  'Meneur scoreur',
  'Scoreur',
  'Shooteur d’élite',
  '3&D',
  'Slasheur',
  'Défenseur extérieur',
  'Ailier polyvalent',
  'Intérieur shooteur',
  'Intérieur offensif',
  'Protecteur de cercle',
  'Rebondeur',
  'Pivot créateur',
  'Licorne',
  'Joueur de rôle',
] as const;

const NOMS: Record<CleAttribut, string> = Object.fromEntries(ATTRIBUTS.map((a) => [a.cle, a.nom.toLowerCase()])) as Record<CleAttribut, string>;

const DESCRIPTIONS: Record<string, string> = {
  'Meneur organisateur': 'Il dirige le jeu, cherche d’abord ses coéquipiers et rend ses partenaires meilleurs.',
  'Meneur scoreur': 'Meneur qui pense d’abord à marquer : il crée son tir en sortie de dribble et porte l’attaque.',
  Scoreur: 'Arme offensive principale, capable de marquer de partout et de prendre les tirs importants.',
  'Shooteur d’élite': 'Spécialiste du tir extérieur : sa simple présence écarte les défenses.',
  '3&D': 'Joueur de complément idéal : il défend dur sur les extérieurs et sanctionne à 3 pts.',
  Slasheur: 'Attaque le cercle en pénétration, vit dans la raquette et provoque des fautes.',
  'Défenseur extérieur': 'Profil défensif : il colle aux meilleurs extérieurs adverses et vole des ballons.',
  'Ailier polyvalent': 'Contribue partout : points, rebonds, passes et défense sur plusieurs postes.',
  'Intérieur shooteur': 'Intérieur capable d’écarter le jeu avec son tir, qui ouvre la raquette pour les autres.',
  'Intérieur offensif': 'Marqueur près du cercle, efficace dos au panier et à la finition.',
  'Protecteur de cercle': 'Ancre défensive : il contre, dissuade et ferme la raquette.',
  Rebondeur: 'Domine sous les panneaux et offre des secondes chances à son équipe.',
  'Pivot créateur': 'Pivot qui distribue le jeu depuis le poste haut ou bas, rare et précieux.',
  Licorne: 'Intérieur hors norme : il protège le cercle, prend des rebonds et shoote de loin. Un profil quasi unique.',
  'Joueur de rôle': 'Joueur d’appoint qui fait le travail demandé sans être une option majeure.',
};

const ESTIME_ARCH: Record<string, Style> = {
  'Meneur organisateur': 'Offensif',
  'Meneur scoreur': 'Offensif',
  Scoreur: 'Offensif',
  'Shooteur d’élite': 'Offensif',
  '3&D': 'Équilibré',
  Slasheur: 'Offensif',
  'Défenseur extérieur': 'Défensif',
  'Ailier polyvalent': 'Équilibré',
  'Intérieur shooteur': 'Offensif',
  'Intérieur offensif': 'Offensif',
  'Protecteur de cercle': 'Défensif',
  Rebondeur: 'Défensif',
  'Pivot créateur': 'Offensif',
  Licorne: 'Équilibré',
  'Joueur de rôle': 'Équilibré',
};

/**
 * Archétype calculé automatiquement. Les seuils sont calés sur la répartition réelle des notes
 * (ex. : un contre à 55 chez un intérieur, c'est déjà le top 15 %).
 */
export function archetypeAuto(j: Joueur): string {
  const a = j.attributs;
  const { usage, creation, part3 } = j.tendances;
  if (j.poste === 'C' || j.poste === 'PF') {
    if (creation >= 5.5 && a.passe >= 58) return 'Pivot créateur';
    if (a.contre >= 60 && a.tir3 >= 62 && usage >= 20) return 'Licorne';
    if (j.poste === 'PF' && a.tir3 >= 68 && a.defExt >= 60) return '3&D';
    if (a.tir3 >= 70 && part3 >= 0.35) return 'Intérieur shooteur';
    if (usage >= 21 && a.finition >= 66) return 'Intérieur offensif';
    if (a.contre >= 55 || (a.defInt >= 75 && a.contre >= 48)) return 'Protecteur de cercle';
    if (a.rebond >= 64) return 'Rebondeur';
    if (j.poste === 'PF' && a.tir3 >= 65 && a.defExt >= 55) return '3&D';
    if (usage >= 18) return 'Intérieur offensif';
    if (a.defInt >= 65) return 'Protecteur de cercle';
    if (a.rebond >= 58) return 'Rebondeur';
    if (a.tir3 >= 66 && part3 >= 0.35) return 'Intérieur shooteur';
    return 'Joueur de rôle';
  }
  if (j.poste === 'PG' && creation >= 6.5) return usage >= 25 ? 'Meneur scoreur' : 'Meneur organisateur';
  if (usage >= 24.5) return j.poste === 'PG' ? 'Meneur scoreur' : 'Scoreur';
  if (j.poste === 'SF' && a.rebond >= 46 && creation >= 4 && usage >= 19) return 'Ailier polyvalent';
  if (a.tir3 >= 84 && part3 >= 0.5) return 'Shooteur d’élite';
  if (a.tir3 >= 72 && a.defExt >= 62) return '3&D';
  if (a.defExt >= 66 || a.interception >= 68) return 'Défenseur extérieur';
  if (a.finition >= 60 && part3 < 0.4) return 'Slasheur';
  if (usage >= 20) return j.poste === 'PG' ? 'Meneur scoreur' : 'Scoreur';
  if (a.tir3 >= 76 && part3 >= 0.45) return 'Shooteur d’élite';
  if (creation >= 5) return 'Meneur organisateur';
  if (j.poste === 'SF' && a.rebond >= 45) return 'Ailier polyvalent';
  return 'Joueur de rôle';
}

/** Attributs pertinents pour juger forces/faiblesses selon le poste. */
const PERTINENTS: Record<Joueur['poste'], CleAttribut[]> = {
  PG: ['tir3', 'miDistance', 'finition', 'passe', 'dribble', 'defExt', 'interception', 'vitesse', 'qi', 'lancerFranc'],
  SG: ['tir3', 'miDistance', 'finition', 'passe', 'dribble', 'defExt', 'interception', 'vitesse', 'lancerFranc', 'detente'],
  SF: ['tir3', 'miDistance', 'finition', 'passe', 'dribble', 'defExt', 'defInt', 'rebond', 'detente', 'interception'],
  PF: ['tir3', 'finition', 'passe', 'defInt', 'defExt', 'rebond', 'contre', 'force', 'detente', 'miDistance'],
  C: ['finition', 'passe', 'defInt', 'rebond', 'contre', 'force', 'tir3', 'lancerFranc', 'defExt', 'miDistance'],
};

export function profilJoueur(j: Joueur): ProfilJoueur {
  const archetype = j.archetype ?? archetypeAuto(j);
  const a = j.attributs;
  const tries = [...PERTINENTS[j.poste]].sort((x, y) => a[y] - a[x]);
  const pointsForts = tries.filter((k) => a[k] >= 66).slice(0, 3);
  const pointsFaibles = tries.filter((k) => a[k] < 45).reverse().slice(0, 2);
  const etiquettes: string[] = [];
  if (a.passe >= 66 || j.tendances.creation >= 6.5) etiquettes.push('Playmaker');
  if (j.tendances.usage >= 24) etiquettes.push('Option n°1');
  if (a.tir3 >= 84) etiquettes.push('Shooteur');
  if (a.rebond >= 65) etiquettes.push('Rebondeur');
  if (a.contre >= 58) etiquettes.push('Contreur');
  if (a.defExt >= 72 || a.interception >= 72 || a.defInt >= 76) etiquettes.push('Défenseur');
  if (a.finition >= 72) etiquettes.push('Finisseur');
  if (a.sangFroid >= 75) etiquettes.push('Clutch');
  if (a.leadership >= 78) etiquettes.push('Leader');

  // Style : forces offensives et défensives comparées à celles des joueurs du même gabarit.
  const grand = j.poste === 'C' || j.poste === 'PF';
  const att = (a.tir3 + a.miDistance + a.finition + a.passe + a.dribble) / 5 + Math.max(0, j.tendances.usage - 16) * 0.8;
  const def = (a.defExt + a.defInt + a.interception + a.contre + a.rebond) / 5;
  const zAtt = (att - (grand ? 53.8 : 58.9)) / (grand ? 10 : 11);
  const zDef = (def - (grand ? 50.2 : 45.2)) / (grand ? 7.5 : 6);
  let style: Style = zAtt - zDef > 0.6 ? 'Offensif' : zDef - zAtt > 0.6 ? 'Défensif' : 'Équilibré';
  if (j.archetype) style = ESTIME_ARCH[archetype] ?? style;

  const forts = pointsForts.map((k) => NOMS[k]);
  const faibles = pointsFaibles.map((k) => NOMS[k]);
  let description = `${archetype}. ${DESCRIPTIONS[archetype] ?? ''}`;
  if (forts.length) description += ` Points forts : ${forts.join(', ')}.`;
  if (faibles.length) description += ` À améliorer : ${faibles.join(', ')}.`;
  if (j.age <= 22 && j.potentiel - j.general >= 8) description += ' Gros potentiel de progression.';
  else if (j.age >= 34) description += ' Vétéran expérimenté, en fin de carrière.';
  return { archetype, style, etiquettes, description, pointsForts: forts, pointsFaibles: faibles };
}
