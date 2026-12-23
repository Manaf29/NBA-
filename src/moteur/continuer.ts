import { LIGUE } from './marque';
// Bouton « Continuer » (façon Football Manager) : on avance jour après jour et on s'arrête tout seul dès qu'un
// événement te concerne (jour de match, conférence de presse, joueur qui veut te voir, blessure, deadline,
// All-Star, fin de phase, grosse actu sur ton équipe).

import { jourAllStar } from './allstar';
import { annonceDue } from './annonces';
import { jourDeadline } from './trades';
import { demandesEntretien } from './vestiaire';
import { prochainMatch, type Ligue } from './saison';
import { dossiersOuverts, instant } from './siege';

export interface Arret {
  raison: string;
  /** page à ouvrir pour réagir */
  page?:
    | 'joueur'
    | 'actualites'
    | 'vestiaire'
    | 'echanges'
    | 'allstar'
    | 'tableau'
    | 'equipe'
    | 'playoffs'
    | 'commissaire'
    | 'dossiers'
    | 'rapports'
    | 'agenda';
  /** précision (dossier, rapport, joueur, article) */
  id?: string;
  /** endroit précis de la page où agir */
  ancre?: string;
}

/** Prépare une condition d'arrêt à partir de l'état actuel ; `arret` dit pourquoi on s'est arrêté. */
export function preparerContinuer(ligue: Ligue, maxJours = 60) {
  if (ligue.mode === 'commissaire') return continuerCommissaire(ligue);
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
    if ((l.presse?.enAttente.length ?? 0) > conferences)
      return fin({ raison: 'Les journalistes t’attendent en conférence de presse', page: 'actualites', ancre: 'conference' });
    const nouvelles = (l.actualites ?? []).filter((a) => !actusVues.has(a.id) && a.equipes.includes(moi));
    const grave = nouvelles.find((a) => a.type === 'blessure' || a.importance >= 3 || (a.importance >= 2 && a.type !== 'match' && a.type !== 'performance'));
    if (grave) {
      // Droit au but : la fiche du blessé, ou l'article lui-même.
      const blesse = grave.type === 'blessure' ? grave.joueurs.find((id) => l.joueurs[id]?.equipeId === moi) : undefined;
      return fin(blesse ? { raison: grave.titre, page: 'joueur', id: blesse } : { raison: grave.titre, page: 'actualites', id: grave.id });
    }
    const veulent = demandesEntretien(l).find((j) => !entretiens.has(j.id));
    if (veulent) return fin({ raison: `${veulent.nom} demande à te voir`, page: 'vestiaire', id: veulent.id });
    const cle = arretCalendrier(l);
    if (cle) return fin(cle);
    const pm = prochainMatch(l, moi);
    if (pm && pm.jour === l.jour) return fin({ raison: 'Jour de match' });
    if (joues >= maxJours) return fin({ raison: `${maxJours} jours simulés` });
    return false;
  };
  return { stop, etat };
}

/** Mode Commissaire : on s'arrête quand un dossier arrive, au rapport de la semaine, à un rendez-vous de l'agenda, à chaque nouvelle phase. */
function continuerCommissaire(ligue: Ligue) {
  const phase = ligue.phase;
  const dossiersVus = new Set(dossiersOuverts(ligue).map((d) => d.id));
  const rapports = ligue.siege?.rapports.length ?? 0;
  const debut = instant(ligue);
  const etat: { arret: Arret | null; matchJoue?: string } = { arret: null };
  const stop = (l: Ligue, joues: number): boolean => {
    if (joues === 0) return false;
    const fin = (a: Arret) => ((etat.arret = a), true);
    if (l.phase !== phase) {
      const noms: Record<string, string> = { playin: 'Le play-in commence', playoffs: 'Les playoffs commencent', terminee: 'La saison est terminée' };
      return fin({ raison: noms[l.phase] ?? 'Nouvelle phase', page: l.phase === 'terminee' ? 'tableau' : 'playoffs' });
    }
    const nouveau = dossiersOuverts(l).find((d) => !dossiersVus.has(d.id));
    if (nouveau) return fin({ raison: `Nouveau dossier : ${nouveau.titre}`, page: 'dossiers', id: nouveau.id });
    const siege = l.siege;
    if (siege && siege.rapports.length > rapports) {
      const r = siege.rapports[siege.rapports.length - 1];
      return fin({ raison: r.titre, page: 'rapports', id: r.id });
    }
    const rdv = siege?.agenda.find((e) => e.quand > debut && e.quand <= instant(l));
    if (rdv) return fin({ raison: `${rdv.icone} ${rdv.titre} : ${rdv.texte}`, page: 'agenda' });
    const cle = arretCalendrier(l);
    if (cle) return fin({ ...cle, raison: cle.raison.replace(', tes joueurs soufflent', '') });
    if (joues >= 30) return fin({ raison: '30 jours simulés' });
    return false;
  };
  return { stop, etat };
}

/**
 * Dates clés où toute simulation s'arrête, même « une semaine » ou « jusqu'à la fin de la phase » :
 * veille de la trade deadline, début de l'All-Star break, jour du All-Star Game.
 */
export function arretCalendrier(l: Ligue): Arret | null {
  if (l.phase === 'playoffs') {
    const fini = tourTermineHier(l);
    // Grand moment pas encore annoncé (début des playoffs, Finales NBA) : on s'arrête toujours, l'annonce plein écran suit.
    const annonce = annonceDue(l);
    if (!fini && annonce?.type === 'playoffs') return { raison: 'Les playoffs commencent', page: 'playoffs' };
    if (!fini && annonce?.type === 'finales') return { raison: `Les Finales ${LIGUE} commencent`, page: 'playoffs' };
    return fini
      ? {
          raison: `Fin ${NOMS_TOURS_DE[fini]} : place ${NOMS_TOURS_DE[fini + 1].replace(/^d(u|es) /, (m) => (m === 'du ' ? 'au ' : 'aux '))}`,
          page: 'playoffs',
        }
      : null;
  }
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

/** Noms des tours de playoffs, avec l'article (« du 1er tour », « des Finales NBA »). */
export const NOMS_TOURS_DE: Record<number, string> = {
  1: 'du 1er tour',
  2: 'des demi-finales de conférence',
  3: 'des finales de conférence',
  4: `des Finales ${LIGUE}`,
};
const NB_SERIES: Record<number, number> = { 1: 8, 2: 4, 3: 2 };

/** Premier tour de playoffs pas encore terminé (5 si tout est joué). */
export function tourEnCours(l: Ligue): number {
  const ouverts = l.series.filter((s) => !s.vainqueur).map((s) => s.tour);
  if (ouverts.length) return Math.min(...ouverts);
  const max = Math.max(0, ...l.series.map((s) => s.tour));
  return max >= 4 ? 5 : max + 1;
}

/** Tour (1 à 3) dont la dernière série s'est terminée la veille, sinon null. */
function tourTermineHier(l: Ligue): number | null {
  for (const t of [1, 2, 3]) {
    const series = l.series.filter((s) => s.tour === t);
    if (series.length !== NB_SERIES[t] || series.some((s) => !s.vainqueur)) continue;
    const dernier = Math.max(...series.flatMap((s) => s.matchs.map((m) => l.resultats[m]?.jour ?? -1)));
    if (dernier === l.jour - 1) return t;
  }
  return null;
}
