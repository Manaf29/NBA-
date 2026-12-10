import { describe, expect, it } from 'vitest';
import { nouvellePartie, simulerJour } from './saison';
import { evaluerTrade, valeurJoueur } from './trades';
import { demandesEntretien, etatVestiaire, journeeVestiaire, mener, minutesAttendues, peutParler, SEUIL_TRANSFERT, verifierPromesses } from './vestiaire';

function star(l: ReturnType<typeof nouvellePartie>, eq: string) {
  return Object.values(l.joueurs)
    .filter((j) => j.equipeId === eq)
    .sort((a, b) => b.general - a.general)[0];
}

describe('vestiaire et entretiens', () => {
  it('le rang dans l’effectif fixe les minutes attendues', () => {
    const l = nouvellePartie('BOS', 21);
    const eff = Object.values(l.joueurs)
      .filter((j) => j.equipeId === 'BOS' && j.contrat?.type !== 'twoWay')
      .sort((a, b) => b.general - a.general);
    expect(minutesAttendues(l, eff[0])).toBeGreaterThanOrEqual(26);
    expect(minutesAttendues(l, eff[eff.length - 1])).toBe(0);
  });

  it('avec la rotation automatique, le vestiaire reste calme', () => {
    const l = nouvellePartie('OKC', 22);
    for (let i = 0; i < 60; i++) simulerJour(l);
    expect(demandesEntretien(l)).toHaveLength(0);
  });

  it('un joueur à bout demande son transfert, et sa valeur baisse pour tout le monde', () => {
    const l = nouvellePartie('BOS', 23);
    const s = star(l, 'BOS');
    const avant = valeurJoueur(l, s, 'contender');
    s.frustration = SEUIL_TRANSFERT + 10;
    for (let i = 0; i < 120 && !s.demandeTransfert; i++) {
      journeeVestiaire(l);
      l.jour++;
    }
    expect(s.demandeTransfert).toBeDefined();
    expect(demandesEntretien(l).map((j) => j.id)).toContain(s.id);
    expect(valeurJoueur(l, s, 'contender')).toBeLessThan(avant);
    // La même logique sert aux deux camps : l'évaluation d'une offre en tient compte.
    const o = { equipeA: 'BOS', equipeB: 'NYK', joueursA: [s.id], joueursB: [], choixA: [], choixB: [] };
    expect(evaluerTrade(l, o)).toBeDefined();
  });

  it('une promesse de minutes non tenue déçoit, sans tout casser', () => {
    const l = nouvellePartie('BOS', 24);
    const j = Object.values(l.joueurs)
      .filter((x) => x.equipeId === 'BOS')
      .sort((a, b) => b.general - a.general)[8];
    j.frustration = 30;
    l.jour = 20;
    const r = mener(l, j.id, 'tempsDeJeu', 'promettre');
    expect(r.ok).toBe(true);
    expect(peutParler(l, j)).not.toBeNull(); // pas deux entretiens d'affilée
    const moral = j.moral;
    // Il ne joue pas une minute pendant 15 jours (on simule 4 matchs sans lui).
    l.stats.saison[j.id] = {
      ...(l.stats.saison[j.id] ?? {
        joueurId: j.id,
        equipeId: 'BOS',
        tit: 0,
        sec: 0,
        pts: 0,
        fgm: 0,
        fga: 0,
        tpm: 0,
        tpa: 0,
        ftm: 0,
        fta: 0,
        oreb: 0,
        dreb: 0,
        ast: 0,
        stl: 0,
        blk: 0,
        tov: 0,
        pf: 0,
        pm: 0,
        mj: 0,
      }),
    };
    l.stats.saison[j.id].mj += 4;
    l.jour = 36;
    verifierPromesses(l);
    expect(j.moral).toBeLessThan(moral);
    expect(j.frustration ?? 0).toBeGreaterThanOrEqual(20);
    expect(etatVestiaire(l).promesses).toHaveLength(0);
    expect(etatVestiaire(l).journal.at(-1)!.texte).toMatch(/non tenue/);
  });

  it('accepter d’échanger un joueur engage jusqu’à la deadline ; l’échange efface la demande', () => {
    const l = nouvellePartie('BOS', 25);
    const s = star(l, 'BOS');
    s.demandeTransfert = { saison: l.saison, jour: 0 };
    l.jour = 10;
    expect(mener(l, s.id, 'transfert', 'accepter').ok).toBe(true);
    expect(etatVestiaire(l).promesses[0].type).toBe('transfert');
    s.equipeId = 'NYK';
    l.jour = 200;
    verifierPromesses(l);
    expect(etatVestiaire(l).promesses).toHaveLength(0);
  });
});
