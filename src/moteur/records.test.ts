import { describe, expect, it } from 'vitest';
import { enregistrerRecords, recordsCarriere, recordsLigue, recordsPerso, recordsSaison, recordsSaisonEquipe, saisonEquipe } from './records';
import { nouvellePartie, simulerJours } from './saison';

describe('records', () => {
  it('suit les records sur un match, par saison et en carrière', () => {
    const l = nouvellePartie('BOS', 2024);
    simulerJours(l, 30);
    // Avant la mi-saison, la saison en cours ne compte pas encore comme « meilleure saison ».
    expect(recordsSaison(l, 'pts').length).toBe(0);
    simulerJours(l, 70);
    const rec = recordsLigue(l);
    const pts = rec.match.pts;
    expect(pts.length).toBe(10);
    for (let i = 1; i < pts.length; i++) expect(pts[i - 1].valeur).toBeGreaterThanOrEqual(pts[i].valeur);
    // Le record perso d'un joueur du top est bien sa meilleure perf.
    const meilleur = pts[0];
    expect(recordsPerso(l, meilleur.joueurId).match.pts?.valeur).toBe(meilleur.valeur);
    // Un match n'est jamais compté deux fois.
    const avant = JSON.stringify(rec.match);
    enregistrerRecords(l, l.resultats[meilleur.matchId]);
    expect(JSON.stringify(l.records!.match)).toBe(avant);
    expect(recordsSaison(l, 'pts').length).toBeGreaterThan(0);
    expect(recordsCarriere(l, 'pts')[0].valeur).toBeGreaterThan(100);
    // Records d'équipe : chaque franchise a ses tops, et la saison en cours compte pour les séries et les points.
    expect(rec.parEquipe.BOS?.pts?.length).toBeGreaterThan(0);
    expect(rec.equipes.pts[0].valeur).toBeGreaterThanOrEqual(rec.equipes.pts[9].valeur);
    const s = saisonEquipe(Object.values(l.resultats), 'BOS');
    expect(s.pts).toBeGreaterThan(80);
    expect(recordsSaisonEquipe(l, 'serieV')[0].valeur).toBeGreaterThanOrEqual(s.serieV!);
    expect(recordsSaisonEquipe(l, 'contre')[0].valeur).toBeLessThanOrEqual(recordsSaisonEquipe(l, 'contre')[1].valeur);
  });
});
