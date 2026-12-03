import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { nouvellePartie, simulerJours } from '../moteur/saison';
import { charger, listerParties, sauvegarder, supprimer, chargerAjustements, sauvegarderAjustements } from './db';

describe('sauvegarde IndexedDB', () => {
  it('sauvegarde, recharge à l’identique, liste et supprime une partie', async () => {
    const ligue = nouvellePartie('NYK', 77);
    simulerJours(ligue, 10);
    await sauvegarder(ligue);
    const rechargee = await charger(ligue.id);
    expect(rechargee).not.toBeNull();
    expect(rechargee!.jour).toBe(ligue.jour);
    expect(Object.keys(rechargee!.resultats)).toHaveLength(Object.keys(ligue.resultats).length);
    expect(rechargee!.joueurs['jalen-brunson'].attributs).toEqual(ligue.joueurs['jalen-brunson'].attributs);
    // La partie rechargée continue exactement comme l'originale.
    simulerJours(ligue, 5);
    simulerJours(rechargee!, 5);
    expect(Object.values(rechargee!.resultats).map((r) => r.scoreDom)).toEqual(Object.values(ligue.resultats).map((r) => r.scoreDom));
    const liste = await listerParties();
    expect(liste.map((p) => p.id)).toContain(ligue.id);
    await supprimer(ligue.id);
    expect(await charger(ligue.id)).toBeNull();
  });

  it('garde tes ajustements de notes pour les prochaines parties', async () => {
    expect(await chargerAjustements()).toEqual({});
    await sauvegarderAjustements({ 'giannis-antetokounmpo': { general: 95 } });
    expect((await chargerAjustements())['giannis-antetokounmpo'].general).toBe(95);
  });
});
