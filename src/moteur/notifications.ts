/** Boîte de réception : tout ce qui touche ton équipe (blessures, rumeurs, récompenses, proprio, contrats…). */
import type { Ligue } from './saison';

export type CatNotif =
  | 'siege'
  | 'blessure'
  | 'rumeur'
  | 'recompense'
  | 'proprio'
  | 'direction'
  | 'contrat'
  | 'transaction'
  | 'marketing'
  | 'selection'
  | 'vestiaire'
  | 'info';

export const INFOS_NOTIF: Record<CatNotif, { emoji: string; nom: string }> = {
  siege: { emoji: '🏛️', nom: 'Siège' },
  blessure: { emoji: '🚑', nom: 'Infirmerie' },
  rumeur: { emoji: '👂', nom: 'Rumeurs' },
  recompense: { emoji: '🏆', nom: 'Récompenses' },
  proprio: { emoji: '🎩', nom: 'Proprio' },
  direction: { emoji: '📋', nom: 'Direction' },
  contrat: { emoji: '✍️', nom: 'Contrats' },
  transaction: { emoji: '', nom: 'Transactions' },
  marketing: { emoji: '', nom: 'Marketing' },
  selection: { emoji: '', nom: 'Sélections' },
  vestiaire: { emoji: '🗣️', nom: 'Vestiaire' },
  info: { emoji: '📰', nom: 'Infos' },
};

export interface Notif {
  id: string;
  saison: number;
  jour: number;
  cat: CatNotif;
  titre: string;
  texte: string;
  lu?: boolean;
  /** joueur concerné (pour ouvrir sa fiche) */
  joueurId?: string;
  /** page à ouvrir */
  page?: string;
  /** précision sur la page : identifiant (match, équipe…) et onglet à ouvrir */
  pageId?: string;
  onglet?: string;
  /** élément de la page où descendre (id HTML) */
  ancre?: string;
  /** actualité d'origine (ouvre l'article) */
  actuId?: string;
}

const MAX_NOTIFS = 200;

/** En mode Commissaire, seuls les messages du siège et de la ligue arrivent (rien sur une équipe à toi). */
const CATS_COMMISSAIRE: CatNotif[] = ['siege', 'recompense', 'info'];

export function notifier(ligue: Ligue, n: Omit<Notif, 'id' | 'saison' | 'jour'>): void {
  if (ligue.mode === 'commissaire' && !CATS_COMMISSAIRE.includes(n.cat)) return;
  const liste = (ligue.notifications ??= []);
  // Pas de doublon le même jour.
  if (liste.some((x) => x.jour === ligue.jour && x.saison === ligue.saison && x.titre === n.titre)) return;
  liste.push({ ...n, id: `${ligue.saison}-${ligue.jour}-${liste.length}-${Math.floor(Math.random() * 1e6)}`, saison: ligue.saison, jour: ligue.jour });
  if (liste.length > MAX_NOTIFS) liste.splice(0, liste.length - MAX_NOTIFS);
}

/** Efface un message, ou tous ceux de la liste donnée. */
export function effacerMessages(ligue: Ligue, ids: string[]): void {
  const a = new Set(ids);
  ligue.notifications = (ligue.notifications ?? []).filter((n) => !a.has(n.id));
}

export function nonLues(ligue: Ligue): Notif[] {
  return (ligue.notifications ?? []).filter((n) => !n.lu);
}

/** Contrats qui arrivent à échéance : un rappel de la direction à mi-saison et à la fin de la saison régulière. */
export function rappelContrats(ligue: Ligue): void {
  const fins = Object.values(ligue.joueurs).filter((j) => j.equipeId === ligue.equipeJoueur && j.contrat && j.contrat.annees <= 1);
  if (!fins.length) return;
  const noms = fins
    .sort((a, b) => b.general - a.general)
    .map((j) => `${j.nom} (${j.poste}, ${j.age} ans)`)
    .join(', ');
  notifier(ligue, {
    cat: 'contrat',
    titre: `${fins.length} contrat${fins.length > 1 ? 's' : ''} en fin de saison`,
    texte: `Ton directeur administratif te rappelle que ces contrats se terminent à la fin de la saison : ${noms}. Pense à prolonger ceux que tu veux garder avant qu’ils ne testent le marché.`,
    page: 'equipe',
    onglet: 'contrats',
  });
}
