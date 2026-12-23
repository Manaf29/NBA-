import { LIGUE_DEV } from './marque';
import type { Ligue } from './saison';
import type { PlanTactique, Tactique } from './tactiques';

export const PLANS_MAX = 12;

const copie = (t: Tactique): Tactique => JSON.parse(JSON.stringify(t));

export function plansTactiques(ligue: Ligue): PlanTactique[] {
  return ligue.plansTactiques ?? [];
}

/** Enregistre (ou remplace, si le nom existe déjà) la tactique donnée sous ce nom. */
export function enregistrerPlan(ligue: Ligue, nom: string, tactique: Tactique): { ok: boolean; message: string } {
  const n = nom.trim().slice(0, 40);
  if (!n) return { ok: false, message: 'Donne un nom à ton plan.' };
  const plans = (ligue.plansTactiques ??= []);
  const plan: PlanTactique = { nom: n, tactique: copie(tactique), saison: ligue.saison, jour: ligue.jour };
  const i = plans.findIndex((p) => p.nom.toLowerCase() === n.toLowerCase());
  if (i >= 0) plans[i] = plan;
  else if (plans.length >= PLANS_MAX) return { ok: false, message: `Maximum ${PLANS_MAX} plans : supprimes-en un d’abord.` };
  else plans.push(plan);
  ligue.planActif = n;
  return { ok: true, message: i >= 0 ? `Plan « ${n} » mis à jour.` : `Plan « ${n} » enregistré.` };
}

/** Joueurs du plan qui ne sont plus disponibles (transférés, coupés, envoyés en G-League…). */
export function absentsDuPlan(ligue: Ligue, plan: PlanTactique): string[] {
  const t = plan.tactique;
  const ids = new Set([...(t.cinq ?? []), ...(t.finDeMatch ?? []), ...Object.keys(t.minutes ?? {})]);
  return [...ids].filter((id) => ligue.joueurs[id]?.equipeId !== ligue.equipeJoueur || !!ligue.joueurs[id]?.gLeague);
}

/** Applique le plan à mon équipe ; les joueurs partis sont retirés (le staff complète automatiquement). */
export function chargerPlan(ligue: Ligue, nom: string): { ok: boolean; message: string } {
  const plan = plansTactiques(ligue).find((p) => p.nom === nom);
  if (!plan) return { ok: false, message: 'Plan introuvable.' };
  const partis = new Set(absentsDuPlan(ligue, plan));
  const t = copie(plan.tactique);
  if (t.cinq) {
    t.cinq = t.cinq.filter((id) => !partis.has(id));
    if (t.cinq.length < 5) {
      if (!t.cinq.length) delete t.cinq;
      t.cinqOrdonne = false;
    }
  }
  if (t.finDeMatch) t.finDeMatch = t.finDeMatch.filter((id) => !partis.has(id));
  if (t.minutes) {
    for (const id of partis) delete t.minutes[id];
    if (!Object.keys(t.minutes).length) delete t.minutes;
  }
  (ligue.tactiques ??= {})[ligue.equipeJoueur] = t;
  ligue.planActif = plan.nom;
  const noms = [...partis].map((id) => ligue.joueurs[id]?.nom ?? 'un joueur parti').join(', ');
  return {
    ok: true,
    message: partis.size
      ? `Plan « ${plan.nom} » chargé. Indisponibles (partis ou en ${LIGUE_DEV}) : ${noms} (le staff complète).`
      : `Plan « ${plan.nom} » chargé.`,
  };
}

export function supprimerPlan(ligue: Ligue, nom: string): void {
  ligue.plansTactiques = plansTactiques(ligue).filter((p) => p.nom !== nom);
  if (ligue.planActif === nom) delete ligue.planActif;
}

/** Vrai si la tactique actuelle est exactement celle du plan. */
export function planIdentique(ligue: Ligue, plan: PlanTactique): boolean {
  const t = ligue.tactiques?.[ligue.equipeJoueur];
  return !!t && JSON.stringify(t) === JSON.stringify(plan.tactique);
}
