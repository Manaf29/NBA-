import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { nouvellePartie, ouvrirIntersaison, simulerJour, lancerSaison, coupEnvoi } from './saison';
import { campPossible, CLUBS, invitables, organiserCamp, potentielRevele, signerInvite } from './trainingcamp';

describe('training camp', () => {
  it('tournée à l’étranger : matchs, effets, invités testés et signés', () => {
    const l = nouvellePartie('DAL', 41);
    coupEnvoi(l);
    expect(campPossible(l)).not.toBeNull(); // pas pendant la saison
    while (l.phase !== 'terminee') simulerJour(l);
    ouvrirIntersaison(l);
    expect(campPossible(l)).toBeNull();
    // Un Français dans l'effectif pour vérifier l'accueil au pays.
    const francais = Object.values(l.joueurs).find((j) => j.equipeId === 'DAL')!;
    francais.pays = 'FR';
    const moralAvant = francais.moral;
    const pop = l.coach.popularite;
    const invites = invitables(l)
      .slice(0, 2)
      .map((j) => j.id);
    expect(invites).toHaveLength(2);
    expect(organiserCamp(l, 'europe', ['rma', 'oly'], []).ok).toBe(false); // il faut 3 ou 4 clubs
    const r = organiserCamp(l, 'europe', ['rma', 'oly', 'asv'], invites);
    expect(r.ok).toBe(true);
    expect(r.camp!.matchs).toHaveLength(3);
    for (const m of r.camp!.matchs) expect(m.pour).not.toBe(m.contre);
    expect(francais.moral).toBeGreaterThan(moralAvant);
    expect(l.coach.popularite).toBeGreaterThanOrEqual(pop + 1);
    expect(campPossible(l)).not.toBeNull(); // un seul camp par été
    expect(potentielRevele(l, invites[0])).toBe(true);
    expect(signerInvite(l, invites[0])).toBeNull();
    expect(l.joueurs[invites[0]].equipeId).toBe('DAL');
    expect(signerInvite(l, invitables(l)[5].id)).not.toBeNull(); // pas invité
    lancerSaison(l);
    expect(l.actualites!.some((a) => a.titre.includes('tournée en Europe'))).toBe(true);
  }, 30000);

  it(`chaque continent propose au moins 4 clubs, plus faibles que les équipes ${LIGUE}`, () => {
    for (const clubs of Object.values(CLUBS)) {
      expect(clubs.length).toBeGreaterThanOrEqual(4);
      for (const c of clubs) expect(c.niveau).toBeLessThan(73);
    }
  });
});
