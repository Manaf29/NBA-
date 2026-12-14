// Actions importantes qui t'attendent (façon Football Manager) : tant qu'elles ne sont pas faites, « Continuer »
// ne fait pas avancer le temps et te ramène à l'endroit où agir. Chaque action peut aussi être confiée à ton staff.

import { candidatsVoteCoach, NB_VOTE_COACH } from './allstar';
import { reunionAnnuelle, voteConseille } from './commissaire';
import type { Ligue } from './saison';
import type { Conference } from './types';

export interface ActionRequise {
  id: 'voteAllStar' | 'reunionProprietaires';
  titre: string;
  texte: string;
  page: 'allstar' | 'commissaire';
  /** libellé du bouton pour laisser le staff s'en charger */
  delegation: string;
}

const CONFS: Conference[] = ['Est', 'Ouest'];

export function actionsRequises(ligue: Ligue): ActionRequise[] {
  const res: ActionRequise[] = [];
  if (ligue.mode === 'commissaire') return res;
  // Vote des coachs pour les remplaçants All-Star : entre l'annonce des titulaires et celle des remplaçants.
  const prep = ligue.allStarPrep?.saison === ligue.saison ? ligue.allStarPrep : undefined;
  if (ligue.phase === 'saison' && prep?.titulaires && !prep.remplacants) {
    const fait = CONFS.every((c) => (prep.voteMoi?.[c]?.length ?? 0) >= Math.min(NB_VOTE_COACH, candidatsVoteCoach(ligue, c).length));
    if (!fait)
      res.push({
        id: 'voteAllStar',
        titre: 'Vote des coachs pour les remplaçants All-Star',
        texte: `Choisis ${NB_VOTE_COACH} remplaçants dans chaque conférence avant de continuer.`,
        page: 'allstar',
        delegation: 'Laisser mon assistant voter',
      });
  }
  // Réunion des propriétaires : tu votes à la place de ton propriétaire.
  const r = reunionAnnuelle(ligue);
  if (ligue.phase === 'intersaison' && r && !r.tenue && r.propositions.some((p) => p.monVote === undefined)) {
    res.push({
      id: 'reunionProprietaires',
      titre: 'Réunion des propriétaires : ton vote est attendu',
      texte: 'Vote pour ou contre chaque proposition avant de lancer la saison.',
      page: 'commissaire',
      delegation: 'Voter selon l’intérêt du club',
    });
  }
  return res;
}

/** Confie l'action au staff : ton assistant vote pour toi, selon l'intérêt du club. */
export function deleguerAction(ligue: Ligue, id: ActionRequise['id']): void {
  if (id === 'voteAllStar') {
    const prep = (ligue.allStarPrep ??= { saison: ligue.saison });
    const v = (prep.voteMoi ??= { Est: [], Ouest: [] });
    for (const c of CONFS) {
      const reste = candidatsVoteCoach(ligue, c).filter((x) => !v[c].includes(x));
      v[c] = [...v[c], ...reste].slice(0, NB_VOTE_COACH);
    }
  } else {
    const r = reunionAnnuelle(ligue);
    for (const p of r?.propositions ?? []) if (p.monVote === undefined) p.monVote = voteConseille(ligue, p);
  }
}
