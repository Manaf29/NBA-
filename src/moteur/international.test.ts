import { describe, expect, it } from 'vitest';
import { carriereInternationale, competitionDeLAnnee, disputerTournoi, drapeau, etatInternational, basculerCompetition, preparerTournoi, rangNation } from './international';
import { nouvellePartie, ouvrirIntersaison, simulerJour } from './saison';

describe('compétitions internationales', () => {
  it('calendrier : Coupe du monde, JO, EuroBasket, puis un été sans', () => {
    expect([2027, 2028, 2029, 2030, 2031].map(competitionDeLAnnee)).toEqual(['cdm', 'jo', 'euro', null, 'cdm']);
    expect(drapeau('FR')).toBe('🇫🇷');
  });

  it('se prépare après les playoffs, se joue, et laisse des traces chez les joueurs', () => {
    const l = nouvellePartie('BOS', 81);
    expect(preparerTournoi(l)).not.toBeNull(); // 2027 : Coupe du monde (prépare même en saison si on le demande)
    l.international = undefined;
    while (l.phase !== 'terminee') simulerJour(l);
    const t = etatInternational(l).tournois.find((x) => x.annee === 2027)!;
    expect(t.comp).toBe('cdm');
    expect(t.equipes).toHaveLength(32);
    expect(t.groupes.every((g) => g.length === 4)).toBe(true);
    expect(t.equipes.map((e) => e.pays)).toContain('QA'); // l'hôte
    for (const e of t.equipes) {
      expect(e.joueurs).toHaveLength(12);
      for (const s of e.joueurs) if (s.id) expect(l.joueurs[s.id].pays).toBe(e.pays);
    }
    disputerTournoi(l, t);
    expect(t.joue).toBe(true);
    expect(new Set(t.classement).size).toBe(32);
    const finale = t.matchs.find((m) => m.tour === 'Finale')!;
    expect([finale.a, finale.b]).toContain(t.classement[0]);
    expect(t.matchs.filter((m) => m.tour.startsWith('Groupe'))).toHaveLength(48);
    // Scores FIBA plausibles.
    const moy = t.matchs.reduce((s, m) => s + m.sa + m.sb, 0) / t.matchs.length / 2;
    expect(moy).toBeGreaterThan(70);
    expect(moy).toBeLessThan(95);
    expect(t.mvp).toBeDefined();
    const nba = t.equipes.flatMap((e) => e.joueurs.filter((s) => s.id && s.mj > 0));
    expect(nba.length).toBeGreaterThan(20);
    expect(carriereInternationale(l, nba[0].id!)[0].rang).toBe(rangNation(t, t.equipes.find((e) => e.joueurs.includes(nba[0]))!.pays));
    // Les effets (moral) sont appliqués après la remise à zéro de l'intersaison.
    const medaille = t.equipes.find((e) => e.pays === t.classement[0])!.joueurs.find((s) => s.id && l.joueurs[s.id]);
    ouvrirIntersaison(l);
    if (medaille && l.joueurs[medaille.id!]) expect(l.joueurs[medaille.id!].moral).toBeGreaterThan(60);
    expect(l.international!.effets).toHaveLength(0);
  }, 30000);

  it('une compétition désactivée ne se joue pas', () => {
    const l = nouvellePartie('BOS', 82);
    basculerCompetition(l, 'cdm');
    l.saison = 2027;
    expect(preparerTournoi(l)).toBeNull();
  });
});
