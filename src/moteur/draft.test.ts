import { describe, expect, it } from 'vitest';
import { avancerDraft, choixCourant, drafter, preparerDraft, prospectsDisponibles, tirerLoterie } from './draft';
import { nouvellePartie, nouvelleSaison, simulerJours, type Ligue } from './saison';

const base: Ligue = nouvellePartie('BOS', 2024);
simulerJours(base, 400);

describe('draft', () => {
  it('génère une classe crédible : n°1 vers 77-85, 2e tour dans les 60', () => {
    const l = structuredClone(base);
    const d = preparerDraft(l);
    expect(d.prospects.length).toBe(80);
    const notes = d.prospects.map((p) => p.joueur.general).sort((a, b) => b - a);
    expect(notes[0]).toBeGreaterThanOrEqual(76);
    expect(notes[0]).toBeLessThanOrEqual(85);
    expect(notes[30]).toBeGreaterThanOrEqual(60);
    expect(notes[30]).toBeLessThanOrEqual(72);
    expect(notes[59]).toBeGreaterThanOrEqual(54);
    for (const p of d.prospects) {
      expect(p.joueur.potentiel).toBeGreaterThanOrEqual(p.joueur.general);
      expect(p.joueur.age).toBeLessThanOrEqual(23);
    }
  });

  it('la loterie ne concerne que les équipes hors playoffs, 60 choix au total', () => {
    const l = structuredClone(base);
    const d = tirerLoterie(l, 'nba2019');
    expect(d.loterie).toHaveLength(14);
    expect(d.ordre).toHaveLength(60);
    const lot = new Set(d.loterie!.map((x) => x.equipeId));
    for (const c of d.ordre.slice(0, 14)) expect(lot.has(c.origine ?? c.equipeId)).toBe(true); // un choix échangé garde sa place
    // Une équipe recule d'au plus 4 places (4 choix tirés au sort).
    for (const x of d.loterie!) expect(x.numero - x.rangBilan).toBeLessThanOrEqual(4);
    expect(tirerLoterie(structuredClone(base), '321').loterie).toHaveLength(16);
  });

  it("l'IA drafte et s'arrête à mon choix ; je peux choisir", () => {
    const l = structuredClone(base);
    avancerDraft(l, true);
    const d = l.draft!;
    const c = choixCourant(d)!;
    expect(c.equipeId).toBe('BOS');
    const p = prospectsDisponibles(d)[0];
    const j = drafter(l, p.joueur.id);
    expect(j.equipeId).toBe('BOS');
    expect(j.rookie).toBe(true);
    expect(j.contrat?.annees).toBeGreaterThan(0);
  });

  it('la saison suivante intègre les rookies avec leur note et des effectifs complets', () => {
    const l = structuredClone(base);
    nouvelleSaison(l);
    const rookies = Object.values(l.joueurs).filter((j) => j.classe === 2027 && j.draft);
    expect(rookies.length).toBeGreaterThanOrEqual(50);
    const n1 = rookies.find((j) => j.draft!.choix === 1)!;
    expect(n1.rookie).toBe(true);
    expect(n1.general).toBeGreaterThanOrEqual(70);
    for (const e of l.equipes) {
      const std = Object.values(l.joueurs).filter((j) => j.equipeId === e.id && j.contrat?.type !== 'twoWay');
      expect(std.length).toBeLessThanOrEqual(15);
      expect(std.length).toBeGreaterThanOrEqual(13);
    }
  });
});
