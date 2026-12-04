import { describe, expect, it } from 'vitest';
import { filActualites, MAX_ACTUS, publier, serieEnCours } from './actualites';
import { appliquerEffet, etatPresse, expirerConferences, repondre } from './presse';
import { coupEnvoi, nouvellePartie, simulerJour } from './saison';

describe('actualités', () => {
  it('remplit le fil pendant la saison avec des faits réels de la partie', () => {
    const l = nouvellePartie('BOS', 11);
    for (let i = 0; i < 40; i++) simulerJour(l);
    const fil = filActualites(l);
    expect(fil.length).toBeGreaterThan(40);
    // Les plus récentes d'abord.
    expect(fil[0].jour).toBeGreaterThanOrEqual(fil[fil.length - 1].jour);
    // Chaque match de mon équipe a son résumé.
    const mesMatchs = Object.values(l.resultats).filter((r) => r.domicile === 'BOS' || r.exterieur === 'BOS');
    expect(filActualites(l, { type: 'match', equipe: 'BOS' }).length).toBe(mesMatchs.length);
    // Les performances citées existent vraiment dans les box scores.
    for (const a of filActualites(l, { type: 'performance' }).slice(0, 10)) {
      const pts = Number(a.texte.match(/avec (\d+) points/)?.[1]);
      const existe = Object.values(l.resultats).some((r) => r.jour === a.jour && r.box.some((b) => b.joueurId === a.joueurs[0] && b.pts === pts));
      expect(existe).toBe(true);
    }
    // Un magazine publie au moins un article par semaine environ.
    expect(filActualites(l, { type: 'article' }).length).toBeGreaterThanOrEqual(4);
  }, 120000);

  it('calcule la série en cours et limite la taille du fil', () => {
    const l = nouvellePartie('BOS', 12);
    for (let i = 0; i < 20; i++) simulerJour(l);
    const s = serieEnCours(l, 'BOS');
    expect(s).not.toBe(0);
    for (let i = 0; i < MAX_ACTUS + 50; i++) publier(l, { type: 'rumeur', titre: `r${i}`, texte: '', equipes: [], joueurs: [], importance: 1 });
    expect(l.actualites!.length).toBe(MAX_ACTUS);
  });
});

describe('conférences de presse', () => {
  it('ouvre la conférence de rentrée et applique les effets des réponses', () => {
    const l = nouvellePartie('BOS', 13);
    coupEnvoi(l);
    const p = etatPresse(l);
    expect(p.enAttente).toHaveLength(1);
    const c = p.enAttente[0];
    expect(c.contexte).toBe('debutSaison');
    expect(c.questions.length).toBeGreaterThanOrEqual(2);
    const q0 = c.questions[0];
    const effet = q0.reponses.find((r) => r.ton === 'confiant')!.effet;
    const moralAvant = Object.values(l.joueurs).filter((j) => j.equipeId === 'BOS').map((j) => j.moral);
    expect(repondre(l, c.id, 0, 'confiant')).toBeNull();
    expect(repondre(l, c.id, 0, 'prudent')).not.toBeNull(); // on ne répond qu'une fois
    const moralApres = Object.values(l.joueurs).filter((j) => j.equipeId === 'BOS').map((j) => j.moral);
    moralApres.forEach((m, i) => expect(m).toBe(Math.min(95, moralAvant[i] + (effet.moralEquipe ?? 0))));
    c.questions.forEach((_, i) => i > 0 && repondre(l, c.id, i, 'prudent'));
    expect(p.enAttente).toHaveLength(0);
    expect(p.historique).toHaveLength(1);
    expect(filActualites(l, { type: 'presse' })).toHaveLength(1);
  });

  it('ignorer la presse fait baisser la popularité', () => {
    const l = nouvellePartie('BOS', 14);
    coupEnvoi(l);
    const avant = l.coach.popularite;
    l.jour = 7;
    expirerConferences(l);
    expect(etatPresse(l).enAttente).toHaveLength(0);
    expect(etatPresse(l).historique[0].ignoree).toBe(true);
    expect(l.coach.popularite).toBe(avant - 1);
  });

  it('un pronostic se paie si le match est perdu', () => {
    const l = nouvellePartie('BOS', 15);
    const p = etatPresse(l);
    p.enAttente = [];
    const m = l.calendrier.find((x) => x.jour === l.jour && (x.domicile === 'BOS' || x.exterieur === 'BOS')) ?? l.calendrier.find((x) => x.domicile === 'BOS')!;
    l.jour = m.jour;
    p.paris[m.id] = 'combatif';
    const pop = l.coach.popularite;
    simulerJour(l);
    const r = l.resultats[m.id];
    const gagne = (r.domicile === 'BOS') === r.scoreDom > r.scoreExt;
    expect(p.paris[m.id]).toBeUndefined();
    expect(l.coach.popularite - pop).toBe(gagne ? 3 : -3);
  });

  it('borne les effets (moral 20-95, popularité 0-100)', () => {
    const l = nouvellePartie('BOS', 16);
    for (let i = 0; i < 30; i++) appliquerEffet(l, { moralEquipe: 10, popularite: 10, confiance: 10 });
    expect(Math.max(...Object.values(l.joueurs).filter((j) => j.equipeId === 'BOS').map((j) => j.moral))).toBe(95);
    expect(l.coach.popularite).toBe(100);
    expect(l.proprio!.confiance).toBe(100);
  });
});

describe('réglages de la presse', () => {
  it('mon assistant va aux conférences d’après-match, sauf pour les matchs que je choisis', async () => {
    const { changerReglagePresse, basculerJeVais } = await import('./presse');
    const l = nouvellePartie('BOS', 15);
    coupEnvoi(l);
    for (const c of [...etatPresse(l).enAttente]) repondre(l, c.id, 0, 'prudent');
    changerReglagePresse(l, 'avantMatch', 'assistant');
    changerReglagePresse(l, 'apresMatch', 'assistant');
    const pop = l.coach.popularite;
    for (let i = 0; i < 60; i++) simulerJour(l);
    expect(etatPresse(l).enAttente.filter((c) => c.contexte !== 'recrue')).toHaveLength(0);
    expect(l.coach.popularite).toBeGreaterThanOrEqual(pop); // pas de pénalité : c'était prévu
    // Pour tous les prochains matchs, j'y vais : les gros matchs m'attendent de nouveau.
    for (const m of l.calendrier.filter((x) => x.jour >= l.jour && (x.domicile === 'BOS' || x.exterieur === 'BOS'))) basculerJeVais(l, m.id);
    let vu = false;
    for (let i = 0; i < 60 && !vu; i++) {
      simulerJour(l);
      vu = etatPresse(l).enAttente.some((c) => c.contexte === 'avantMatch' || c.contexte === 'apresMatch');
    }
    expect(vu).toBe(true);
  }, 120000);
});
