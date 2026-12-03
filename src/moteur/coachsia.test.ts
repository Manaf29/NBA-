import { describe, expect, it } from 'vitest';
import { nomDirigeant } from './awards';
import { attributCoach } from './coach';
import { bilanCarriere, coachDe, intersaisonCoachs, registreCoachs, SEUIL_HOF_COACH } from './coachsia';
import { nouvellePartie, ouvrirIntersaison, simulerJour } from './saison';

describe('coachs de l’IA', () => {
  it('chaque équipe de l’IA a son coach, avec ses attributs', () => {
    const l = nouvellePartie('BOS', 71);
    const reg = registreCoachs(l);
    expect(Object.keys(reg.parEquipe)).toHaveLength(l.equipes.length - 1);
    expect(coachDe(l, 'BOS')).toBeNull();
    const c = coachDe(l, 'NYK')!;
    expect(nomDirigeant(l, 'NYK', 'coach')).toBe(c.nom);
    expect(attributCoach(l, 'NYK', 'tactique')).toBe(c.attributs.tactique);
    expect(attributCoach(l, 'NYK', 'negociation')).toBe(60);
    // Si je prends une autre équipe, son coach se retrouve libre et Boston en reçoit un.
    l.equipeJoueur = 'NYK';
    registreCoachs(l);
    expect(c.equipeId).toBeNull();
    expect(coachDe(l, 'BOS')).not.toBeNull();
  });

  it('fin de saison : bilans inscrits, postes vacants pourvus ; Hall of Fame des coachs', () => {
    const l = nouvellePartie('BOS', 72);
    while (l.phase !== 'terminee') simulerJour(l);
    const reg = l.coachsIA!;
    expect(Object.keys(reg.parEquipe)).toHaveLength(l.equipes.length - 1);
    for (const id of Object.values(reg.parEquipe)) expect(reg.coachs[id].equipeId).not.toBeNull();
    const champion = l.champion!;
    if (champion !== 'BOS') expect(coachDe(l, champion)!.titres).toBe(1);
    const partis = reg.mouvements.filter((m) => m.saison === l.saison);
    for (const m of partis) expect(coachDe(l, m.equipeId)!.nom).toBe(m.arrive);
    const anciens = Object.values(reg.coachs).filter((c) => c.saisons.length === 1);
    expect(anciens.length).toBeGreaterThanOrEqual(l.equipes.length - 1);
    // Une légende part à la retraite : elle entre au Hall of Fame l'été suivant.
    const legende = coachDe(l, 'LAL')!;
    legende.avant = { saisons: 25, v: 1200, d: 850, titres: 3, coachAnnee: 2, playoffs: 18 };
    legende.equipeId = null;
    delete reg.parEquipe.LAL;
    legende.retraite = l.saison;
    ouvrirIntersaison(l);
    expect(reg.hof.some((h) => h.coachId === legende.id)).toBe(true);
    expect(bilanCarriere(legende).titres).toBeGreaterThanOrEqual(3);
    expect(coachDe(l, 'LAL')).not.toBeNull(); // le poste est repourvu
    // Pas deux fois.
    expect(intersaisonCoachs(l).some((h) => h.coachId === legende.id)).toBe(false);
    expect(SEUIL_HOF_COACH).toBeGreaterThan(0);
  }, 30000);
});
