// Prolongations de contrat en cours de route : tu négocies avec ton joueur avant qu'il n'arrive en fin de contrat.
// Même logique de valeur que la free agency (valeur marchande, personnalité, rôle, ambition, talent de négociation).

import { formaterMillions, seuilsCap } from './contrats';
import { avisJoueur, demandeInitiale, evaluerOffre, personnalite, roleProbable, type Demande } from './freeagency';
import { noter } from './intersaison';
import { notifier } from './notifications';
import { formaterDate, nomSaison, type Ligue } from './saison';
import type { Joueur } from './types';

/** Prolongation possible à partir de 2 saisons de la fin du contrat (saison en cours comprise). */
export const ANNEES_AVANT_FIN = 2;
const REFUS_MAX = 3;
const PAUSE_JOURS = 30;

/** Saison où démarrerait la prolongation (juste après le contrat actuel). */
export function saisonDebutProlongation(ligue: Ligue, j: Joueur): number {
  return ligue.saison + (j.contrat?.annees ?? 0);
}

/** null si tu peux négocier une prolongation avec ce joueur, sinon la raison. */
export function prolongationImpossible(ligue: Ligue, j: Joueur): string | null {
  const c = j.contrat;
  if (j.equipeId !== ligue.equipeJoueur || !c) return 'Ce n’est pas un joueur sous contrat chez toi.';
  if (c.type === 'twoWay') return 'Contrat two-way : il ne se prolonge pas en cours de route.';
  if (c.prolongation) return null;
  if (c.annees > ANNEES_AVANT_FIN)
    return `Trop tôt : la prolongation s’ouvre à ${ANNEES_AVANT_FIN} saisons de la fin de son contrat (en ${nomSaison(ligue.saison + c.annees - ANNEES_AVANT_FIN)}).`;
  if (j.demandeTransfert) return `${j.nom} a demandé son transfert : il refuse de parler de prolongation.`;
  const d = j.discussionProlongation;
  if (d?.ferme && d.saison === ligue.saison && ligue.jour < d.jour + PAUSE_JOURS)
    return `${j.nom} ne veut plus en parler avant le ${formaterDate(ligue, d.jour + PAUSE_JOURS)} (trop d’offres refusées).`;
  return null;
}

/** Ce que demande le joueur pour prolonger : sa valeur à la fin de son contrat, plus s'il n'est pas content. */
export function demandeProlongation(ligue: Ligue, j: Joueur): Demande {
  const d = demandeInitiale(j, saisonDebutProlongation(ligue, j));
  const mecontent = Math.max(0, 60 - j.moral) / 200;
  return { salaire: Math.min(maxProlongation(ligue, j), Math.round((d.salaire * (1 + mecontent)) / 10_000) * 10_000), annees: d.annees };
}

/** Salaire maximum autorisé pour la prolongation (contrat max selon l'ancienneté). */
export function maxProlongation(ligue: Ligue, j: Joueur): number {
  return seuilsCap(saisonDebutProlongation(ligue, j)).cap * (j.age >= 30 ? 0.35 : j.age >= 26 ? 0.3 : 0.25);
}

/** Avis du joueur (1 = ce qu'il attend). Même calcul que la free agency, avec un bonus de fidélité et de moral. */
export type OptionContrat = 'joueur' | 'equipe' | undefined;

export function evaluerProlongation(ligue: Ligue, j: Joueur, salaire: number, annees: number, option?: OptionContrat): number {
  const moi = ligue.equipeJoueur;
  const opt = annees >= 2 && option ? { option } : {};
  const base = evaluerOffre(ligue, j, { equipeId: moi, salaire, annees, role: roleProbable(ligue, moi, j), ...opt }, undefined, demandeProlongation(ligue, j));
  return Math.round((base + 0.05 * personnalite(j).fidelite + (j.moral - 60) / 500) * 1000) / 1000;
}

export function avisProlongation(ligue: Ligue, j: Joueur, salaire: number, annees: number, option?: OptionContrat) {
  return avisJoueur(evaluerProlongation(ligue, j, salaire, annees, option));
}

/** Option d'équipe sur la saison prochaine : tu décides avant l'été (exercée = il reste ; refusée = il devient libre). */
export function optionEquipeADecider(ligue: Ligue, j: Joueur): boolean {
  const c = j.contrat;
  return j.equipeId === ligue.equipeJoueur && c?.option === 'equipe' && c.annees === 2;
}

export function deciderOptionEquipe(ligue: Ligue, joueurId: string, decision: 'exercee' | 'refusee'): void {
  const j = ligue.joueurs[joueurId];
  if (!j || !optionEquipeADecider(ligue, j)) return;
  j.contrat!.decisionOption = decision;
}

/** Tu proposes une prolongation. Le joueur accepte si l'offre lui convient ; trop de refus et il coupe la discussion un mois. */
export function proposerProlongation(
  ligue: Ligue,
  joueurId: string,
  salaire: number,
  annees: number,
  option?: OptionContrat,
): { ok: boolean; message: string } {
  const j = ligue.joueurs[joueurId];
  if (!j) return { ok: false, message: 'Joueur introuvable.' };
  const raison = prolongationImpossible(ligue, j);
  if (raison) return { ok: false, message: raison };
  if (j.contrat!.prolongation) return { ok: false, message: `${j.nom} a déjà prolongé.` };
  const debut = saisonDebutProlongation(ligue, j);
  const s = seuilsCap(debut);
  if (annees < 1 || annees > 5) return { ok: false, message: 'Une prolongation dure de 1 à 5 saisons.' };
  if (salaire < s.minimum) return { ok: false, message: `Le salaire minimum est de ${formaterMillions(s.minimum)}.` };
  const max = maxProlongation(ligue, j);
  if (salaire > max + 1) return { ok: false, message: `Au-dessus du contrat max autorisé (${formaterMillions(max)}).` };
  if (option && annees < 2) return { ok: false, message: 'Une option porte sur la dernière année : il faut au moins 2 ans.' };
  const score = evaluerProlongation(ligue, j, salaire, annees, option);
  if (score < 0.97) {
    const d = j.discussionProlongation?.saison === ligue.saison ? j.discussionProlongation : { saison: ligue.saison, jour: ligue.jour, refus: 0 };
    d.refus++;
    d.jour = ligue.jour;
    d.ferme = d.refus >= REFUS_MAX;
    j.discussionProlongation = d;
    j.moral = Math.max(20, j.moral - (score < 0.85 ? 3 : 1));
    const dem = demandeProlongation(ligue, j);
    return {
      ok: false,
      message: d.ferme
        ? `${j.nom} refuse et coupe la discussion pour un mois. Il attend environ ${formaterMillions(dem.salaire)} sur ${dem.annees} ans.`
        : `${j.nom} refuse (${avisJoueur(score).texte.toLowerCase().replace(/\.$/, '')}). Son agent parle d’environ ${formaterMillions(dem.salaire)} sur ${dem.annees} ans.`,
    };
  }
  j.contrat!.prolongation = { salaire: Math.round(salaire), annees, signeeSaison: ligue.saison, ...(option ? { option } : {}) };
  delete j.discussionProlongation;
  j.moral = Math.min(95, j.moral + 6);
  const clause = option === 'joueur' ? ', dernière année en option joueur' : option === 'equipe' ? ', dernière année en option équipe' : '';
  const texte = `${j.nom} prolonge de ${annees} an${annees > 1 ? 's' : ''} (${formaterMillions(salaire)} par saison à partir de ${nomSaison(debut)}${clause}).`;
  noter(ligue, { type: 'prolongation', joueurId: j.id, nom: j.nom, equipeId: j.equipeId, salaire: Math.round(salaire), annees, texte });
  notifier(ligue, { cat: 'contrat', titre: `✍️ ${j.nom} prolonge`, texte, joueurId: j.id });
  return { ok: true, message: texte };
}

/** Mes joueurs dont le contrat se termine bientôt (prolongeables ou déjà prolongés). */
export function contratsAProlonger(ligue: Ligue): Joueur[] {
  return Object.values(ligue.joueurs)
    .filter((j) => j.equipeId === ligue.equipeJoueur && j.contrat && j.contrat.type !== 'twoWay' && j.contrat.annees <= ANNEES_AVANT_FIN)
    .sort((a, b) => a.contrat!.annees - b.contrat!.annees || b.general - a.general);
}
