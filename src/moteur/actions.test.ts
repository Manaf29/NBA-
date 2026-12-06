import { describe, expect, it } from 'vitest';
import { actionsRequises, deleguerAction } from './actions';
import { jourAllStar } from './allstar';
import { reunionAnnuelle } from './commissaire';
import { nouvellePartie, ouvrirIntersaison, simulerJour } from './saison';

describe('actions obligatoires avant de continuer', () => {
  it('le vote All-Star bloque jusqu’à ce qu’il soit fait (ou confié à l’assistant)', () => {
    const l = nouvellePartie('BOS', 61);
    expect(actionsRequises(l)).toHaveLength(0);
    const j = jourAllStar(l);
    while (l.jour <= j - 17) simulerJour(l);
    expect(actionsRequises(l).map((a) => a.id)).toContain('voteAllStar');
    deleguerAction(l, 'voteAllStar');
    expect(actionsRequises(l)).toHaveLength(0);
    expect(l.allStarPrep!.voteMoi!.Est.length).toBe(7);
  }, 60000);

  it('la réunion des propriétaires attend ton vote', () => {
    const l = nouvellePartie('BOS', 62);
    while (l.phase !== 'terminee') simulerJour(l);
    ouvrirIntersaison(l);
    const r = reunionAnnuelle(l)!;
    if (r.propositions.length) {
      expect(actionsRequises(l).map((a) => a.id)).toContain('reunionProprietaires');
      deleguerAction(l, 'reunionProprietaires');
      expect(r.propositions.every((p) => p.monVote !== undefined)).toBe(true);
    }
    expect(actionsRequises(l)).toHaveLength(0);
  }, 60000);
});
