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

describe('sauvegardes manuelles', () => {
  it('garde une copie, y revient, exporte et réimporte la partie', async () => {
    const { nouvellePartie, simulerJours } = await import('../moteur/saison');
    const db = await import('./db');
    const l = nouvellePartie('MIA', 99);
    await db.sauvegarder(l);
    expect(await db.creerCopie(l, 'Avant la deadline')).toBeNull();
    const jour = l.jour;
    simulerJours(l, 5);
    await db.sauvegarder(l);
    const copies = await db.listerCopies(l.id);
    expect(copies).toHaveLength(1);
    expect(copies[0].nom).toBe('Avant la deadline');
    const revenu = await db.restaurerCopie(copies[0].id);
    expect(revenu!.jour).toBe(jour);
    expect((await db.charger(l.id))!.jour).toBe(jour);
    // Export / import : une nouvelle partie si elle existe déjà.
    const f = db.exporterFichier(revenu!);
    const importee = await db.importerFichier(f.contenu);
    expect(importee.id).not.toBe(l.id);
    expect(importee.jour).toBe(jour);
    await expect(db.importerFichier('{"a":1}')).rejects.toThrow();
    await db.supprimerAvecCopies(l.id);
    expect(await db.listerCopies(l.id)).toHaveLength(0);
  });
});
