import { describe, expect, it } from 'vitest';
import {
  enregistrerRecords,
  recordsCarriere,
  recordsLigue,
  recordsPerso,
  recordsSaison,
  recordsSaisonEquipe,
  saisonEquipe,
  tableRecords,
  type Records,
} from './records';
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

  it('sépare les records des playoffs, et range ceux d’une ancienne partie sans rien perdre', () => {
    const l = nouvellePartie('BOS', 2024);
    simulerJours(l, 40);
    const rec = recordsLigue(l);
    // Un match de playoffs (fabriqué à partir d'un match joué) ne touche que les records des playoffs.
    const r = { ...Object.values(l.resultats)[0], id: 'po-test', phase: 'playoffs' as const };
    r.box = r.box.map((b) => ({ ...b, pts: b.pts + 80 }));
    const avantSaison = JSON.stringify(rec.match.pts);
    enregistrerRecords(l, r);
    l.resultats[r.id] = r;
    expect(JSON.stringify(rec.match.pts)).toBe(avantSaison);
    const po = tableRecords(l, 'playoffs');
    expect(po.match.pts[0].phase).toBe('playoffs');
    expect(po.match.pts[0].valeur).toBeGreaterThan(80);
    expect(l.actualites?.some((a) => a.titre.startsWith('Record des playoffs'))).toBe(true);
    // Ancienne structure (v2) : tout mélangé ; le chargement range les perfs de playoffs à part.
    const melange: Records = JSON.parse(JSON.stringify(rec));
    melange.v = 2;
    melange.match.pts = [...po.match.pts, ...melange.match.pts];
    const roi = po.match.pts[0];
    (melange.perso[roi.joueurId] ??= {}).pts = roi;
    delete melange.po;
    l.records = melange;
    const migre = recordsLigue(l);
    expect(migre.match.pts.every((p) => p.phase !== 'playoffs')).toBe(true);
    expect(migre.match.pts.length).toBe(rec.match.pts.length);
    expect(tableRecords(l, 'playoffs').match.pts.length).toBe(po.match.pts.length);
    expect(recordsPerso(l, po.match.pts[0].joueurId, 'playoffs').match.pts?.valeur).toBe(po.match.pts[0].valeur);
  });
});
