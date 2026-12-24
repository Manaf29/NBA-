// Actions importantes qui t'attendent (façon Football Manager) : tant qu'elles ne sont pas faites, « Continuer »
// ne fait pas avancer le temps et te ramène à l'endroit où agir. Chaque action peut aussi être confiée à ton staff.

import { candidatsVoteCoach, NB_VOTE_COACH } from './allstar';
import { reunionAnnuelle, voteConseille } from './commissaire';
import { valeurMarche } from './contrats';
import { EFFECTIF_MAX } from './contrats';
import { ajusterEffectifs, excedentEffectif } from './intersaison';
import { optionEquipeADecider } from './prolongations';
import { enPreparation, prochaineEtape } from './saison';
import type { Joueur } from './types';
import type { Ligue } from './saison';
import type { Conference } from './types';

export interface ActionRequise {
  id: 'voteAllStar' | 'reunionProprietaires' | 'optionsEquipe' | 'effectif';
  titre: string;
  texte: string;
  page: 'allstar' | 'commissaire' | 'equipe';
  /** endroit précis de la page où agir */
  ancre?: string;
  /** libellé du bouton pour laisser le staff s'en charger */
  delegation: string;
}

const CONFS: Conference[] = ['Est', 'Ouest'];

export function actionsRequises(ligue: Ligue): ActionRequise[] {
  const res: ActionRequise[] = [];
  if (ligue.mode === 'commissaire') return res;
  // Effectif trop long : à régler au coup d'envoi de la saison, ou avant le prochain match si elle est lancée.
  const trop = ligue.phase === 'saison' ? excedentEffectif(ligue) : 0;
  if (trop && (!enPreparation(ligue) || prochaineEtape(ligue)?.id === 'effectif'))
    res.push({
      id: 'effectif',
      titre: `Effectif à valider : ${trop} joueur(s) de trop`,
      texte: `${EFFECTIF_MAX} contrats au maximum pour jouer (les two-way ne comptent pas). Coupe, passe en two-way ou envoie en équipe de développement les joueurs de ton choix ; tu peux aussi les échanger.`,
      page: 'equipe',
      ancre: 'actions-requises',
      delegation: 'Laisser mon staff trier',
    });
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
        ancre: 'vote-allstar',
        delegation: 'Laisser mon assistant voter',
      });
  }
  // Options d'équipe : rien n'est levé tout seul, tu décides pour chaque joueur avant la free agency.
  const options = optionsAChoisir(ligue);
  if (ligue.phase === 'terminee' && options.length)
    res.push({
      id: 'optionsEquipe',
      titre: `Option équipe à décider : ${options.map((j) => j.nom).join(', ')}`,
      texte: 'Lève l’option (il reste une saison de plus) ou refuse-la (il devient agent libre), ou propose-lui un nouveau contrat depuis sa fiche.',
      page: 'equipe',
      ancre: 'actions-requises',
      delegation: 'Laisser mon staff décider',
    });
  // Réunion des propriétaires : tu votes à la place de ton propriétaire.
  const r = reunionAnnuelle(ligue);
  if (ligue.phase === 'intersaison' && r && !r.tenue && r.propositions.some((p) => p.monVote === undefined)) {
    res.push({
      id: 'reunionProprietaires',
      titre: 'Réunion des propriétaires : ton vote est attendu',
      texte: 'Vote pour ou contre chaque proposition avant de lancer la saison.',
      page: 'commissaire',
      ancre: '~reunion annuelle',
      delegation: 'Voter selon l’intérêt du club',
    });
  }
  return res;
}

/** Mes joueurs dont l'option d'équipe de la saison prochaine attend ma décision. */
export function optionsAChoisir(ligue: Ligue): Joueur[] {
  if (ligue.mode === 'commissaire') return [];
  return Object.values(ligue.joueurs).filter((j) => optionEquipeADecider(ligue, j) && !j.contrat!.decisionOption);
}

/** Confie l'action au staff : ton assistant vote pour toi, selon l'intérêt du club. */
export function deleguerAction(ligue: Ligue, id: ActionRequise['id']): void {
  if (id === 'effectif') ajusterEffectifs(ligue, undefined, [ligue.equipeJoueur]);
  else if (id === 'voteAllStar') {
    const prep = (ligue.allStarPrep ??= { saison: ligue.saison });
    const v = (prep.voteMoi ??= { Est: [], Ouest: [] });
    for (const c of CONFS) {
      const reste = candidatsVoteCoach(ligue, c).filter((x) => !v[c].includes(x));
      v[c] = [...v[c], ...reste].slice(0, NB_VOTE_COACH);
    }
  } else if (id === 'optionsEquipe') {
    // Le staff lève l'option si le joueur vaut au moins à peu près son salaire.
    for (const j of optionsAChoisir(ligue)) j.contrat!.decisionOption = valeurMarche(j, ligue.saison) >= j.contrat!.salaire * 0.85 ? 'exercee' : 'refusee';
  } else {
    const r = reunionAnnuelle(ligue);
    for (const p of r?.propositions ?? []) if (p.monVote === undefined) p.monVote = voteConseille(ligue, p);
  }
}
