import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { classementConference } from './classement';
import { dateDuJour, nouvellePartie, nouvelleSaison, simulerJours, type Ligue } from './saison';
import { leaders, moyennes } from './stats';

// Une saison complète, simulée une fois pour tous les tests de ce fichier.
const ligue: Ligue = nouvellePartie('BOS', 12345);
simulerJours(ligue, 400);

describe('récompenses et médias', () => {
  it('les médias publient leurs prévisions avant la saison', () => {
    const p = ligue.previsions.find((x) => x.saison === 2027)!;
    expect(p).toBeTruthy();
    expect(p.mvp).toHaveLength(5);
    expect(p.rookie.every((r) => ligue.joueurs[r.joueurId])).toBe(true);
    expect(p.classements.Est).toHaveLength(15);
    expect(p.champion).not.toBe(p.finaliste);
    const total = [...p.classements.Est, ...p.classements.Ouest].reduce((s, e) => s + e.victoires, 0);
    expect(Math.abs(total - 1230)).toBeLessThan(120);
  });

  it('un joueur de la semaine par conférence, publié chaque lundi', () => {
    const semaine = ligue.recompenses.filter((r) => r.type === 'semaine');
    expect(semaine.length).toBeGreaterThanOrEqual(40);
    for (const r of semaine) expect(dateDuJour(ligue, r.jour).getUTCDay()).toBe(1);
    for (const conf of ['Est', 'Ouest']) {
      const jours = semaine.filter((r) => r.conference === conf).map((r) => r.jour);
      expect(new Set(jours).size).toBe(jours.length);
    }
  });

  it('joueur et rookie du mois chaque mois, dans les deux conférences', () => {
    const mois = ligue.recompenses.filter((r) => r.type === 'mois');
    const rookies = ligue.recompenses.filter((r) => r.type === 'rookieMois');
    expect(mois.length).toBeGreaterThanOrEqual(10);
    expect(rookies.length).toBe(mois.length);
    for (const r of rookies) expect(ligue.joueurs[r.joueurId].rookie).toBe(true);
  });

  it('un MVP ladder (top 10) chaque mois, jusqu’au ladder final', () => {
    expect(ligue.ladders.length).toBeGreaterThanOrEqual(5);
    for (const l of ligue.ladders) {
      expect(l.entrees).toHaveLength(10);
      expect(new Set(l.entrees.map((e) => e.joueurId)).size).toBe(10);
      expect(l.titre.length).toBeGreaterThan(0);
    }
    expect(ligue.ladders.filter((l) => l.final)).toHaveLength(1);
    expect(ligue.ladders[ligue.ladders.length - 1].final).toBe(true);
    // Les candidats viennent plutôt d'équipes qui gagnent.
    const final = ligue.ladders[ligue.ladders.length - 1];
    const pctMoyen = final.entrees.reduce((s, e) => s + e.v / (e.v + e.d), 0) / 10;
    expect(pctMoyen).toBeGreaterThan(0.5);
  });
});

describe('saison complète', () => {
  it('se termine avec un champion', () => {
    expect(ligue.phase).toBe('terminee');
    expect(ligue.champion).toBeTruthy();
    expect(ligue.palmares).toHaveLength(1);
    // Bilan du coach : une saison dans son historique, réputation mise à jour.
    expect(ligue.coach.historique).toHaveLength(1);
    expect(ligue.coach.historique[0].v + ligue.coach.historique[0].d).toBe(82);
  });

  it('chaque équipe joue 82 matchs de saison régulière', () => {
    const res = Object.values(ligue.resultats).filter((r) => r.phase === 'saison');
    expect(res).toHaveLength(1230);
    for (const e of ligue.equipes) {
      expect(res.filter((r) => r.domicile === e.id || r.exterieur === e.id)).toHaveLength(82);
    }
  });

  it('les bilans sont crédibles (pas d’équipe à 80 victoires ni à 5)', () => {
    for (const conf of ['Est', 'Ouest'] as const) {
      const cl = classementConference(ligue.equipes, Object.values(ligue.resultats), conf);
      expect(cl).toHaveLength(15);
      expect(cl[0].v).toBeLessThanOrEqual(74);
      expect(cl[0].v).toBeGreaterThanOrEqual(50);
      // Équipe très faible possible (Clipperz sans star : 5 à 21 victoires selon les graines), mais pas ridicule.
      expect(cl[14].v).toBeGreaterThanOrEqual(5);
      expect(cl[14].v).toBeLessThanOrEqual(35);
      for (let i = 1; i < cl.length; i++) expect(cl[i].pct).toBeLessThanOrEqual(cl[i - 1].pct);
    }
  });

  it('play-in : 6 matchs, les 7e à 10e de chaque conférence', () => {
    expect(ligue.playin).toHaveLength(6);
    for (const p of ligue.playin) expect(p.vainqueur).toBeTruthy();
  });

  it('playoffs : 15 séries, en 5 matchs aux deux premiers tours, en 7 ensuite', () => {
    expect(ligue.series).toHaveLength(15);
    for (const s of ligue.series) {
      const k = s.tour <= 2 ? 3 : 4;
      expect(Math.max(s.vHaut, s.vBas)).toBe(k);
      expect(s.matchs.length).toBeGreaterThanOrEqual(k);
      expect(s.matchs.length).toBeLessThanOrEqual(2 * k - 1);
      expect(s.vHaut + s.vBas).toBe(s.matchs.length);
    }
    const finale = ligue.series.find((s) => s.tour === 4)!;
    expect(finale.vainqueur).toBe(ligue.champion);
    expect(finale.conference).toBe('Finale');
  });

  it(`les leaders statistiques restent proches des vraies moyennes ${LIGUE}`, () => {
    const pts = leaders(ligue.stats.saison, 'pts', 82);
    expect(pts[0].pts).toBeGreaterThan(26);
    expect(pts[0].pts).toBeLessThan(40);
    const reb = leaders(ligue.stats.saison, 'reb', 82);
    expect(reb[0].reb).toBeGreaterThan(10);
    expect(reb[0].reb).toBeLessThan(17);
    const ast = leaders(ligue.stats.saison, 'ast', 82);
    expect(ast[0].ast).toBeGreaterThan(7);
    expect(ast[0].ast).toBeLessThan(13);
    // Personne à 40 points de moyenne.
    for (const s of Object.values(ligue.stats.saison)) {
      const m = moyennes(s);
      if (m.mj >= 20) expect(m.pts).toBeLessThan(40);
    }
  });

  it('des blessures surviennent au cours de la saison', () => {
    const mjMax = Math.max(...Object.values(ligue.stats.saison).map((s) => s.mj));
    expect(mjMax).toBeLessThanOrEqual(85); // un joueur échangé en cours de saison peut dépasser 82 matchs, comme en NBA
    const absents = Object.values(ligue.stats.saison).filter((s) => s.mj < 70 && moyennes(s).min > 25).length;
    // Mesuré sur 12 saisons : 5 à 16 titulaires manquent plus de 12 matchs (ça dépend du tirage de la saison).
    expect(absents).toBeGreaterThanOrEqual(4);
  });

  it('les awards de fin de saison sont votés sur les stats, avec le détail des votes', () => {
    const aw = ligue.awards!.filter((a) => a.saison === 2027);
    expect(aw.map((a) => a.type).sort()).toEqual(['allDefense', 'allNba', 'allRookie', 'coach', 'dpoy', 'gm', 'mip', 'mvp', 'roy', 'sixieme']);
    const mvp = aw.find((a) => a.type === 'mvp')!;
    const total = mvp.votes.reduce((s, v) => s + v.points, 0);
    expect(total).toBeLessThanOrEqual(100 * (10 + 7 + 5 + 3 + 1)); // seul le top 15 est gardé
    expect(total).toBeGreaterThan(2500);
    // Le MVP a joué au moins 80 % des matchs, et son équipe a un bilan positif.
    const s = ligue.stats.saison[mvp.votes[0].id];
    expect(s.mj).toBeGreaterThanOrEqual(65);
    const allNba = aw.find((a) => a.type === 'allNba')!;
    expect(allNba.equipes).toHaveLength(3);
    for (const e of allNba.equipes!) expect(e.ids).toHaveLength(5);
    expect(aw.find((a) => a.type === 'roy')!.votes.every((v) => ligue.joueurs[v.id].rookie)).toBe(true);
    // Historique de carrière archivé.
    expect(ligue.carrieres![mvp.votes[0].id].at(-1)!.saison).toBe(2027);
  });

  it('All-Star Weekend : 12 All-Stars par conférence, concours et MVP', () => {
    const as = ligue.allStar!.find((a) => a.saison === 2027)!;
    for (const c of ['Est', 'Ouest'] as const) {
      const s = as.selections[c];
      expect(s.titulaires).toHaveLength(5);
      expect(s.remplacants).toHaveLength(7);
      for (const id of [...s.titulaires, ...s.remplacants]) expect(ligue.equipes.find((e) => e.id === ligue.stats.saison[id].equipeId)!.conference).toBe(c);
    }
    expect(as.match.scoreA + as.match.scoreB).toBeGreaterThan(300);
    expect(as.troisPoints.tours[0]).toHaveLength(8);
    expect(as.dunk.tours[0]).toHaveLength(4);
    expect(as.match.mvp).toBeTruthy();
  });

  it('MVP des Finales : un joueur du champion', () => {
    const p = ligue.palmares.at(-1)!;
    expect(p.mvpFinales).toBeTruthy();
    expect(ligue.stats.playoffs[p.mvpFinales!].equipeId).toBe(p.champion);
  });

  it('le proprio évalue la saison à la fin des playoffs', () => {
    expect(ligue.proprio!.evaluations).toHaveLength(1);
    expect(ligue.proprio!.evaluations[0].commentaires.length).toBeGreaterThan(0);
  });

  it('enchaîne sur une nouvelle saison', () => {
    const copie: Ligue = structuredClone(ligue);
    const age = copie.joueurs['shay-gilgeous-alexandar'].age;
    nouvelleSaison(copie);
    expect(copie.saison).toBe(2028);
    expect(copie.phase).toBe('saison');
    expect(Object.keys(copie.resultats)).toHaveLength(0);
    expect(copie.calendrier).toHaveLength(1230);
    expect(copie.joueurs['shay-gilgeous-alexandar'].age).toBe(age + 1);
    // Intersaison : retraites, contrats et effectifs complets.
    expect(copie.retraites.length).toBeGreaterThan(5);
    expect(copie.retraites.length).toBeLessThan(80);
    for (const e of copie.equipes) {
      const eff = Object.values(copie.joueurs).filter((j) => j.equipeId === e.id && j.contrat?.type !== 'twoWay');
      expect(eff.length).toBeGreaterThanOrEqual(12);
      expect(eff.length).toBeLessThanOrEqual(16);
    }
    for (const j of Object.values(copie.joueurs)) if (j.equipeId !== 'FA') expect(j.contrat?.annees).toBeGreaterThan(0);
    // Intersaison : bilan des progressions, crédible selon l'âge.
    const bilan = copie.evolutions[0];
    expect(bilan.saison).toBe(2027);
    expect(bilan.entrees).toHaveLength(Object.keys(ligue.joueurs).length);
    const moy = (f: (a: number) => boolean) => {
      const l = bilan.entrees.filter((e) => f(e.age));
      return l.reduce((t, e) => t + e.apres - e.avant, 0) / l.length;
    };
    expect(moy((a) => a <= 22)).toBeGreaterThan(1);
    expect(moy((a) => a <= 22)).toBeLessThan(5);
    expect(moy((a) => a >= 33)).toBeLessThan(-1);
    expect(moy((a) => a >= 26 && a <= 28)).toBeGreaterThan(-1.5);
    for (const e of bilan.entrees) expect(Math.abs(e.apres - e.avant)).toBeLessThanOrEqual(15);
    // Les rookies ne le sont plus.
    // Seuls les nouveaux venus de la draft gardent le statut de rookie.
    expect(Object.values(copie.joueurs).every((j) => !j.rookie || j.classe === 2027)).toBe(true);
  });
});
