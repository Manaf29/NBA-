// Ta carrière de GM : ton contrat (salaire, durée) et sa renégociation à l'échéance, les budgets de la saison
// suivante discutés avec le proprio, et tes distinctions (GM / Coach de l'année, même sans victoire).
// Les offres des autres franchises se préparent dans proprio.ts (preparerEmploi) et s'appuient sur ta réputation,
// ta saison et tes distinctions.

import { notifier } from './notifications';
import { finances } from './proprio';
import type { Ligue } from './saison';
import { salaireCoach } from './vieperso';

export interface ContratGM {
  /** salaire annuel */
  salaire: number;
  /** première saison du contrat */
  debut: number;
  /** dernière saison couverte */
  fin: number;
  /** renégociation en cours : tentatives déjà faites et contre-proposition du proprio */
  tentatives?: number;
  contreOffre?: { salaire: number; ans: number };
  /** saison de la dernière signature (une renégociation par échéance) */
  signeLe?: number;
}

export const HAUSSES = [0, 0.1, 0.2, 0.35, 0.5] as const;
export const TENTATIVES_MAX = 3;

/** Saison que vise une discussion d'été : la prochaine si la saison est finie, la courante pendant l'intersaison. */
export function saisonVisee(ligue: Ligue): number {
  return ligue.phase === 'terminee' ? ligue.saison + 1 : ligue.saison;
}

/** Ton contrat (créé à la première lecture pour les anciennes parties : 3 saisons au salaire du marché). */
export function contratGM(ligue: Ligue): ContratGM {
  return (ligue.contratGM ??= { salaire: salaireCoach(ligue.coach.reputation), debut: ligue.saison, fin: ligue.saison + 2 });
}

/** Valeur de marché de ton travail : réputation, plus tes distinctions récentes. */
export function valeurMarche(ligue: Ligue): number {
  const bonus = distinctions(ligue).filter((d) => d.saison >= ligue.saison - 1 && d.rang <= 3).length * 0.06;
  return Math.round((salaireCoach(ligue.coach.reputation) * (1 + bonus)) / 10_000) * 10_000;
}

/** Peut-on renégocier ? Pendant l'été (saison finie, intersaison ou avant le premier match) quand le contrat arrive à son terme. */
export function renegociationOuverte(ligue: Ligue): boolean {
  if (!ligue.proprio || ligue.emploi?.licencie) return false;
  if (ligue.rachats?.propriete?.equipeId === ligue.equipeJoueur) return false;
  const c = contratGM(ligue);
  const ete = ligue.phase === 'terminee' || ligue.phase === 'intersaison' || (ligue.phase === 'saison' && Object.keys(ligue.resultats).length === 0);
  return ete && c.fin < saisonVisee(ligue) && c.signeLe !== saisonVisee(ligue);
}

/** Ce que le proprio est prêt à donner (hausse maximale sur le plus haut entre ton salaire et ta valeur de marché). */
function plafondHausse(ligue: Ligue): number {
  const p = ligue.proprio!;
  const derniere = p.evaluations[p.evaluations.length - 1];
  let h = 0.05 + (p.confiance - 50) / 250 + (ligue.coach.attributs.negociation - 60) / 400;
  if (derniere && derniere.delta > 0) h += 0.05;
  if (ligue.emploi && !ligue.emploi.licencie && ligue.emploi.offres.length) h += 0.15; // d'autres clubs te veulent
  h += distinctions(ligue).filter((d) => d.saison === ligue.saison && d.rang <= 3).length * 0.08;
  h *= p.personnalite === 'flambeur' ? 1.25 : p.personnalite === 'econome' ? 0.7 : 1;
  return Math.max(-0.1, Math.min(0.6, h));
}

/** Durée maximale que le proprio accepte (il s'engage longtemps seulement s'il a confiance). */
function dureeMax(ligue: Ligue): number {
  const c = ligue.proprio!.confiance;
  return c >= 80 ? 5 : c >= 65 ? 4 : c >= 50 ? 3 : c >= 35 ? 2 : 1;
}

export interface ReponseContrat {
  issue: 'accepte' | 'contre' | 'refuse';
  message: string;
}

function signer(ligue: Ligue, salaire: number, ans: number): void {
  const vise = saisonVisee(ligue);
  ligue.contratGM = { salaire, debut: vise, fin: vise + ans - 1, signeLe: vise };
  notifier(ligue, {
    cat: 'contrat',
    titre: `Nouveau contrat signé : ${(salaire / 1e6).toFixed(2).replace('.', ',')} M$ par an`,
    texte: `Tu es engagé jusqu’à la fin de la saison ${vise + ans - 2}-${String(vise + ans - 1).slice(2)} (${ans} an${ans > 1 ? 's' : ''}).`,
    page: 'proprio',
  });
}

/** Tu demandes une hausse et une durée ; le proprio accepte, fait une contre-proposition, ou coupe court. */
export function proposerContratGM(ligue: Ligue, hausse: number, ans: number): ReponseContrat {
  if (!renegociationOuverte(ligue)) return { issue: 'refuse', message: 'Ton contrat n’est pas à renégocier en ce moment.' };
  const p = ligue.proprio!;
  const c = contratGM(ligue);
  const base = Math.max(c.salaire, valeurMarche(ligue));
  const demande = Math.round((c.salaire * (1 + hausse)) / 10_000) * 10_000;
  const max = Math.round((base * (1 + plafondHausse(ligue))) / 10_000) * 10_000;
  const dMax = dureeMax(ligue);
  if (demande <= max && ans <= dMax) {
    signer(ligue, demande, ans);
    p.confiance = Math.min(100, p.confiance + 1);
    return {
      issue: 'accepte',
      message: `${p.nom} accepte : ${(demande / 1e6).toFixed(2).replace('.', ',')} M$ par an pendant ${ans} an${ans > 1 ? 's' : ''}.`,
    };
  }
  c.tentatives = (c.tentatives ?? 0) + 1;
  p.confiance = Math.max(0, p.confiance - 1);
  const offre = { salaire: Math.min(demande, max), ans: Math.min(ans, dMax) };
  c.contreOffre = offre;
  const raison =
    demande > max && ans > dMax
      ? 'C’est trop cher et trop long pour moi.'
      : demande > max
        ? 'Ta demande de salaire est trop élevée.'
        : `Je ne m’engage pas sur ${ans} ans pour l’instant.`;
  if (c.tentatives >= TENTATIVES_MAX)
    return {
      issue: 'refuse',
      message: `${raison} C’est ma dernière offre : ${(offre.salaire / 1e6).toFixed(2).replace('.', ',')} M$ sur ${offre.ans} an${offre.ans > 1 ? 's' : ''}, à prendre ou à laisser.`,
    };
  return {
    issue: 'contre',
    message: `${raison} Je te propose ${(offre.salaire / 1e6).toFixed(2).replace('.', ',')} M$ par an sur ${offre.ans} an${offre.ans > 1 ? 's' : ''}.`,
  };
}

/** Tu acceptes la contre-proposition du proprio. */
export function accepterContreOffreGM(ligue: Ligue): string {
  const c = contratGM(ligue);
  if (!c.contreOffre || !renegociationOuverte(ligue)) return 'Aucune proposition en attente.';
  const o = c.contreOffre;
  signer(ligue, o.salaire, o.ans);
  return `Contrat signé : ${(o.salaire / 1e6).toFixed(2).replace('.', ',')} M$ par an pendant ${o.ans} an${o.ans > 1 ? 's' : ''}.`;
}

/** Échéance passée sans signature au coup d'envoi : le proprio prolonge d'un an aux mêmes conditions. */
export function prolongationAutomatique(ligue: Ligue): void {
  if (!ligue.proprio || ligue.rachats?.propriete?.equipeId === ligue.equipeJoueur) return;
  const c = contratGM(ligue);
  if (c.fin >= ligue.saison) return;
  ligue.contratGM = { salaire: c.salaire, debut: ligue.saison, fin: ligue.saison, signeLe: ligue.saison };
  notifier(ligue, {
    cat: 'contrat',
    titre: 'Contrat prolongé d’un an',
    texte: `Faute d’accord cet été, ${ligue.proprio.nom} te prolonge d’une saison aux mêmes conditions. Tu pourras renégocier l’été prochain.`,
    page: 'proprio',
  });
}

/** Fin de saison : rappel quand ton contrat arrive à échéance. */
export function rappelEcheance(ligue: Ligue): void {
  const c = contratGM(ligue);
  if (c.fin !== ligue.saison || !ligue.proprio) return;
  notifier(ligue, {
    cat: 'contrat',
    titre: 'Ton contrat arrive à échéance',
    texte: `Ta dernière saison sous contrat est finie. Renégocie ton salaire avec ${ligue.proprio.nom} (page Proprio), ou écoute les offres des autres clubs.`,
    page: 'proprio',
  });
}

// ---------- Budgets de la saison suivante ----------

export const HAUSSES_BUDGET = [0.1, 0.2, 0.3] as const;

export interface DiscussionBudget {
  saison: number;
  /** budget staff : multiplicateur obtenu */
  facteurStaff?: number;
  /** feu vert pour payer la taxe de luxe (le proprio ne te le reprochera pas) */
  taxe?: boolean;
  /** demandes déjà refusées (une de chaque au plus) */
  refusStaff?: boolean;
  refusTaxe?: boolean;
}

/** Discussion des budgets : en fin de saison et pendant l'été, avant le premier match. */
export function discussionBudgetOuverte(ligue: Ligue): boolean {
  if (!ligue.proprio || ligue.rachats?.propriete?.equipeId === ligue.equipeJoueur || ligue.emploi?.licencie) return false;
  return ligue.phase === 'terminee' || ligue.phase === 'intersaison' || (ligue.phase === 'saison' && Object.keys(ligue.resultats).length === 0);
}

export function discussionBudget(ligue: Ligue): DiscussionBudget {
  const vise = saisonVisee(ligue);
  const p = ligue.proprio!;
  if (p.budgets?.saison !== vise) p.budgets = { saison: vise };
  return p.budgets;
}

/** Multiplicateur du budget staff obtenu pour une saison (1 sans accord). */
export function facteurBudgetStaff(ligue: Ligue, saison: number): number {
  const b = ligue.proprio?.budgets;
  return b && b.saison === saison && b.facteurStaff ? b.facteurStaff : 1;
}

/** Le proprio a donné son feu vert à la taxe de luxe pour cette saison. */
export function taxeAutorisee(ligue: Ligue, saison: number): boolean {
  const b = ligue.proprio?.budgets;
  return !!b && b.saison === saison && !!b.taxe;
}

/** Hausse du budget staff que le proprio peut accepter. */
function margeBudget(ligue: Ligue): number {
  const p = ligue.proprio!;
  const f = finances(ligue, 0, 0);
  let m = (p.confiance - 45) / 200 + (ligue.coach.attributs.negociation - 60) / 400 + (f.resultat > 0 ? 0.05 : -0.05);
  m += { flambeur: 0.15, gagnant: 0.05, patient: 0, econome: -0.1 }[p.personnalite];
  return Math.max(0, Math.min(0.35, m));
}

/** Tu demandes plus de budget pour le staff (une demande refusée par été, la contre-proposition s'applique). */
export function demanderBudgetStaff(ligue: Ligue, hausse: number): ReponseContrat {
  if (!discussionBudgetOuverte(ligue)) return { issue: 'refuse', message: 'Les budgets se discutent en fin de saison et pendant l’été.' };
  const p = ligue.proprio!;
  const d = discussionBudget(ligue);
  if (d.facteurStaff || d.refusStaff) return { issue: 'refuse', message: 'Le budget staff a déjà été discuté pour cette saison.' };
  const marge = margeBudget(ligue);
  const appliquer = (h: number) => {
    d.facteurStaff = 1 + h;
    // L'intersaison est déjà ouverte : le nouveau budget s'applique tout de suite.
    if (ligue.phase !== 'terminee') ligue.budgetStaff = Math.round((ligue.budgetStaff * (1 + h)) / 1e5) * 1e5;
  };
  if (hausse <= marge + 1e-9) {
    appliquer(hausse);
    return { issue: 'accepte', message: `${p.nom} accepte : budget staff +${Math.round(hausse * 100)} % pour la saison prochaine.` };
  }
  const h = Math.floor(marge * 20) / 20; // par tranches de 5 %
  if (h <= 0) {
    d.refusStaff = true;
    return { issue: 'refuse', message: `${p.nom} refuse : « Pas un dollar de plus pour le staff cette année. »` };
  }
  appliquer(h);
  return { issue: 'contre', message: `${p.nom} trouve ça trop : il t’accorde +${Math.round(h * 100)} % sur le budget staff.` };
}

/** Tu demandes le feu vert pour dépasser la taxe de luxe la saison prochaine. */
export function demanderFeuVertTaxe(ligue: Ligue): ReponseContrat {
  if (!discussionBudgetOuverte(ligue)) return { issue: 'refuse', message: 'Les budgets se discutent en fin de saison et pendant l’été.' };
  const p = ligue.proprio!;
  const d = discussionBudget(ligue);
  if (d.taxe || d.refusTaxe) return { issue: 'refuse', message: 'La masse salariale a déjà été discutée pour cette saison.' };
  const seuil = { flambeur: 55, gagnant: 65, patient: 75, econome: 90 }[p.personnalite] - (ligue.coach.attributs.negociation - 60) / 4;
  if (p.confiance >= seuil) {
    d.taxe = true;
    return { issue: 'accepte', message: `${p.nom} : « Si c’est pour gagner, paie la taxe de luxe, je ne te le reprocherai pas. »` };
  }
  d.refusTaxe = true;
  return { issue: 'refuse', message: `${p.nom} : « La taxe de luxe, pas question pour l’instant. Gagne ma confiance d’abord. »` };
}

// ---------- Distinctions ----------

export interface Distinction {
  saison: number;
  type: 'gm' | 'coach';
  rang: number;
  equipeId: string;
}

/** Tes places dans les votes de GM et de Coach de l'année (top 5), saison par saison et club par club. */
export function distinctions(ligue: Ligue): Distinction[] {
  const passages = new Map<number, string>();
  for (const h of ligue.coach.historique) passages.set(h.saison, h.equipeId);
  if (!passages.has(ligue.saison)) passages.set(ligue.saison, ligue.equipeJoueur);
  const res: Distinction[] = [];
  for (const a of ligue.awards ?? []) {
    if (a.type !== 'gm' && a.type !== 'coach') continue;
    const eq = passages.get(a.saison);
    if (!eq) continue;
    const i = a.votes.findIndex((v) => v.id === eq || v.equipeId === eq);
    if (i >= 0 && i < 5) res.push({ saison: a.saison, type: a.type, rang: i + 1, equipeId: eq });
  }
  return res.sort((a, b) => b.saison - a.saison || a.rang - b.rang);
}
