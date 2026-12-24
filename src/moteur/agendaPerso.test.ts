import { describe, expect, it } from 'vitest';
import { jourCourant, mesEvenements } from './agendaPerso';
import { pointsParPeriode } from './quarts';
import {
  coupEnvoi,
  enPreparation,
  jouerMatchPresaison,
  nouvellePartie,
  passerEtape,
  planifierPresaison,
  prochaineEtape,
  rencontrerProprio,
  simulerJours,
} from './saison';
import { simulerMatch } from './match';
import { Aleatoire } from './rng';
import { tactiqueAuto } from './tactiques';
import type { ActionMatch } from './types';

describe('mon calendrier', () => {
  it('avance avec la préparation : proprio, camp, chaque match amical, réunion, coup d’envoi', () => {
    const l = nouvellePartie('LAL', 7);
    expect(enPreparation(l)).toBe(true);
    const jours = [jourCourant(l)];
    // Avant d'y arriver, la présaison est déjà marquée.
    expect(mesEvenements(l).filter((e) => e.titre === 'Match de présaison')).toHaveLength(4);
    rencontrerProprio(l);
    jours.push(jourCourant(l));
    passerEtape(l, 'camp');
    planifierPresaison(l);
    expect(mesEvenements(l).filter((e) => e.titre.startsWith('Amical'))).toHaveLength(4);
    jours.push(jourCourant(l));
    while (prochaineEtape(l)?.id === 'presaison') {
      jouerMatchPresaison(l);
      jours.push(jourCourant(l));
    }
    passerEtape(l, 'reunion');
    jours.push(jourCourant(l));
    expect(jours).toEqual([-24, -21, -15, -13, -11, -9, -2, prochaineEtape(l)!.jour]);
    coupEnvoi(l);
    expect(jourCourant(l)).toBe(l.jour);
    // Une fois la saison lancée, l'avant-saison reste au calendrier, marquée comme faite.
    const avant = mesEvenements(l).filter((e) => e.jour < 0);
    expect(avant.filter((e) => e.titre.startsWith('Amical'))).toHaveLength(4);
    expect(avant.every((e) => e.fait)).toBe(true);
    simulerJours(l, 3);
    expect(jourCourant(l)).toBe(l.jour);
    expect(mesEvenements(l).map((e) => e.titre)).toEqual(expect.arrayContaining(['Trade deadline', 'Play-in', 'Fin de saison régulière']));
  });
});

describe('points par quart-temps en direct', () => {
  const a = (periode: number, scoreDom: number, scoreExt: number) => ({ periode, scoreDom, scoreExt }) as ActionMatch;
  const actions = [a(0, 2, 0), a(0, 25, 30), a(1, 50, 52), a(2, 80, 70), a(3, 100, 100), a(4, 110, 104)];
  it('ne dévoile pas les quart-temps à venir', () => {
    expect(pointsParPeriode(actions, 2, 1)).toEqual({ dom: [25, 25, null, null], ext: [30, 22, null, null] });
    expect(pointsParPeriode(actions, -1, 0)).toEqual({ dom: [0, null, null, null], ext: [0, null, null, null] });
  });
  it('avec prolongation, la somme fait le score', () => {
    const q = pointsParPeriode(actions, 5, 4);
    expect(q.dom).toEqual([25, 25, 30, 20, 10]);
    expect(q.ext.reduce((s: number, x) => s + (x ?? 0), 0)).toBe(104);
  });
});

describe('titulaire absent', () => {
  it('le remplaçant qui a le plus de minutes débute et joue vraiment', () => {
    const l = nouvellePartie('LAL', 7);
    const de = (id: string) =>
      Object.values(l.joueurs)
        .filter((j) => j.equipeId === id)
        .sort((x, y) => y.general - x.general);
    const miens = de('LAL');
    const cinq = miens.slice(0, 5).map((j) => j.id);
    const sixieme = miens[8].id;
    const minutes = Object.fromEntries([...cinq.map((id) => [id, 34]), [miens[8].id, 28], [miens[7].id, 20], [miens[9].id, 22]]);
    const joueurs = miens.filter((j) => j.id !== cinq[1]);
    const r = simulerMatch(
      { equipeId: 'LAL', joueurs, tactique: { ...tactiqueAuto(joueurs), cinq, minutes } } as Parameters<typeof simulerMatch>[0],
      { equipeId: 'BOS', joueurs: de('BOS'), tactique: tactiqueAuto(de('BOS')) } as Parameters<typeof simulerMatch>[1],
      new Aleatoire(3),
      { id: 't', jour: 0, phase: 'saison' },
    );
    const debut = r.box.filter((x) => x.equipeId === 'LAL' && x.titulaire);
    expect(debut.map((x) => x.joueurId)).toContain(sixieme);
    expect(debut.every((x) => x.sec > 600)).toBe(true);
  });
});
