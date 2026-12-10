// Bouton « Continuer » (façon Football Manager) : on avance jour après jour et on s'arrête tout seul dès qu'un
// événement te concerne (jour de match, conférence de presse, joueur qui veut te voir, blessure, deadline,
// All-Star, fin de phase, grosse actu sur ton équipe).

import { jourAllStar } from './allstar';
import { jourDeadline } from './trades';
import { demandesEntretien } from './vestiaire';
import { prochainMatch, type Ligue } from './saison';

export interface Arret {
  raison: string;
  /** page à ouvrir pour réagir */
  page?: 'actualites' | 'vestiaire' | 'echanges' | 'allstar' | 'tableau' | 'equipe' | 'playoffs' | 'commissaire';
}

/** Prépare une condition d'arrêt à partir de l'état actuel ; `arret` dit pourquoi on s'est arrêté. */
export function preparerContinuer(ligue: Ligue, maxJours = 60) {
  const moi = ligue.equipeJoueur;
  const phase = ligue.phase;
  const actusVues = new Set((ligue.actualites ?? []).map((a) => a.id));
  const conferences = ligue.presse?.enAttente.length ?? 0;
  const entretiens = new Set(demandesEntretien(ligue).map((j) => j.id));
  const etat: { arret: Arret | null; matchJoue?: string } = { arret: null };
  const stop = (l: Ligue, joues: number): boolean => {
    if (joues === 0) return false;
    const fin = (a: Arret) => ((etat.arret = a), true);
    // Mon match vient d'être joué : on s'arrête juste après (résultat, conférence, news, puis on repart).
    const monMatch = l.calendrier.find((m) => m.jour === l.jour - 1 && (m.domicile === moi || m.exterieur === moi) && l.resultats[m.id]);
    if (monMatch) {
      etat.matchJoue = monMatch.id;
      if (l.phase === phase) return fin({ raison: 'Match terminé' });
    }
    if (l.phase !== phase) {
      const noms: Record<string, string> = { playin: 'Le play-in commence', playoffs: 'Les playoffs commencent', terminee: 'La saison est terminée' };
      return fin({ raison: noms[l.phase] ?? 'Nouvelle phase', page: l.phase === 'terminee' ? 'tableau' : 'playoffs' });
    }
    if ((l.presse?.enAttente.length ?? 0) > conferences) return fin({ raison: 'Les journalistes t’attendent en conférence de presse', page: 'actualites' });
    const nouvelles = (l.actualites ?? []).filter((a) => !actusVues.has(a.id) && a.equipes.includes(moi));
    const grave = nouvelles.find((a) => a.type === 'blessure' || a.importance >= 3 || (a.importance >= 2 && a.type !== 'match' && a.type !== 'performance'));
    if (grave) return fin({ raison: grave.titre, page: grave.type === 'blessure' ? 'equipe' : 'actualites' });
    const veulent = demandesEntretien(l).find((j) => !entretiens.has(j.id));
    if (veulent) return fin({ raison: `${veulent.nom} demande à te voir`, page: 'vestiaire' });
    const cle = arretCalendrier(l);
    if (cle) return fin(cle);
    const pm = prochainMatch(l, moi);
    if (pm && pm.jour === l.jour) return fin({ raison: 'Jour de match' });
    if (joues >= maxJours) return fin({ raison: `${maxJours} jours simulés` });
    return false;
  };
  return { stop, etat };
}

/**
 * Dates clés où toute simulation s'arrête, même « une semaine » ou « jusqu'à la fin de la phase » :
 * veille de la trade deadline, début de l'All-Star break, jour du All-Star Game.
 */
export function arretCalendrier(l: Ligue): Arret | null {
  if (l.phase !== 'saison') return null;
  const dl = jourDeadline(l);
  if (l.jour === dl - 1) return { raison: 'Trade deadline demain : dernier jour pour les échanges', page: 'echanges' };
  const as = jourAllStar(l);
  const pauseDebut = [3, 2, 1].map((k) => as - k).find((d) => !l.calendrier.some((m) => m.phase === 'saison' && m.jour === d));
  if (pauseDebut !== undefined && l.jour === pauseDebut && pauseDebut < as)
    return { raison: 'All-Star break : pas de match pendant quelques jours, tes joueurs soufflent', page: 'allstar' };
  if (l.jour === as) return { raison: 'C’est le week-end du All-Star', page: 'allstar' };
  return null;
}
