import { describe, expect, it } from 'vitest';
import { evaluerSaison } from './proprio';
import { apportMinimum, conclureVentes, estProprietaire, etatRachats, offreRachat, valeurFranchise, valeurPart } from './rachat';
import { nouvellePartie } from './saison';
import { viePerso } from './vieperso';

describe('rachat de franchise', () => {
  it('valorise les franchises entre 3 et 9 milliards', () => {
    const l = nouvellePartie('OKC', 3);
    for (const e of l.equipes) {
      const v = valeurFranchise(l, e.id);
      expect(v).toBeGreaterThan(3e9);
      expect(v).toBeLessThan(9e9);
    }
  });

  it('rachat réussi : tu deviens propriétaire et GM, sans renvoi possible', () => {
    const l = nouvellePartie('OKC', 3);
    const e = etatRachats(l);
    const prix = valeurFranchise(l, 'UTA');
    e.ventes.push({ saison: l.saison, equipeId: 'UTA', vendeur: 'X', prix, statut: 'ouverte' });
    l.coach.reputation = 70;
    expect(offreRachat(l, 1e6).ok).toBe(false); // sous le minimum
    const vp = viePerso(l);
    vp.argent = 400e6;
    let r = { ok: false, message: '' };
    for (let k = 0; k < 6 && !r.ok; k++) r = offreRachat(l, 300e6 + k * 1e6);
    expect(r.ok).toBe(true);
    expect(apportMinimum(prix)).toBeGreaterThanOrEqual(25e6);
    expect(l.equipeJoueur).toBe('UTA');
    expect(estProprietaire(l)).toBe(true);
    expect(valeurPart(l)).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) evaluerSaison(l, 'Pas de playoffs', 15);
    expect(l.emploi?.licencie).toBeFalsy();
  });

  it('une vente non conclue part à un autre groupe', () => {
    const l = nouvellePartie('OKC', 3);
    etatRachats(l).ventes.push({ saison: l.saison, equipeId: 'MEM', vendeur: 'X', prix: 4e9, statut: 'ouverte' });
    conclureVentes(l);
    const v = etatRachats(l).ventes[0];
    expect(v.statut).toBe('vendue');
    expect(etatRachats(l).nouveauxProprios.MEM).toBe(v.acheteur);
  });
});
