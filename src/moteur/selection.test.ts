import { describe, expect, it } from 'vitest';
import { disputerTournoi, preparerTournois } from './international';
import { nouvellePartie } from './saison';
import { accepterSelection, convoquerMesJoueurs, etatSelection, genererOffresSelection, joueursConvocables, monTournoi } from './selection';

describe('sélection nationale (7b)', () => {
  it('offres dès le départ, head coach : choix des 12, bilan après le tournoi', () => {
    const l = nouvellePartie('BOS', 21);
    l.coach.nationalite = 'FR';
    l.coach.reputation = 70;
    etatSelection(l).annee = 0;
    const offres = genererOffresSelection(l);
    expect(offres.length).toBeGreaterThan(0);
    const head = offres.find((o) => o.role === 'head') ?? offres[0];
    expect(accepterSelection(l, head.pays, head.role)).toBeNull();
    // Force la qualification de ma sélection : on prend la Coupe du monde 2027.
    const ts = preparerTournois(l);
    let t = monTournoi(l, ts);
    if (!t) {
      // pas qualifiée : on prend le poste d'une sélection qualifiée
      const q = ts[0].equipes[0].pays;
      etatSelection(l).poste = { pays: q, role: 'head', depuis: l.saison };
      t = monTournoi(l, ts)!;
    }
    if (etatSelection(l).poste!.role === 'head') {
      const dispo = joueursConvocables(l, t).filter((s) => !s.id || !t!.equipes.find((e) => e.pays === etatSelection(l).poste!.pays)!.forfaits.includes(s.id));
      expect(convoquerMesJoueurs(l, t, dispo.slice(0, 12).map((s) => s.nom))).toBeNull();
    }
    const rep = l.coach.reputation;
    disputerTournoi(l, t);
    const e = etatSelection(l);
    expect(e.historique.length).toBe(1);
    expect(typeof l.coach.reputation).toBe('number');
    expect(Math.abs(l.coach.reputation - rep)).toBeLessThanOrEqual(8);
  });
});
