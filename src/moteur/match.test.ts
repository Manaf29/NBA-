import { LIGUE } from './marque';
import { describe, expect, it } from 'vitest';
import { chargerJoueurs } from './donnees';
import { simulerMatch, choisirCinq } from './match';
import { Aleatoire } from './rng';
import type { Joueur } from './types';

const joueurs = chargerJoueurs();
const equipe = (id: string) => ({ equipeId: id, joueurs: joueurs.filter((j) => j.equipeId === id) });
const ids = [...new Set(joueurs.map((j) => j.equipeId))];
const opts = { id: 't', jour: 0, phase: 'saison' as const };

describe('moteur de match', () => {
  it('produit un vainqueur, des minutes cohérentes et un box score qui colle au score', () => {
    const rng = new Aleatoire(1);
    for (let i = 0; i < 40; i++) {
      const r = simulerMatch(equipe(ids[i % 30]), equipe(ids[(i + 11) % 30]), rng, opts);
      expect(r.scoreDom).not.toBe(r.scoreExt);
      const prol = r.quartsDom.length - 4;
      for (const [eq, score] of [
        [r.domicile, r.scoreDom],
        [r.exterieur, r.scoreExt],
      ] as const) {
        const lignes = r.box.filter((l) => l.equipeId === eq);
        expect(lignes.reduce((s, l) => s + l.pts, 0)).toBe(score);
        const sec = lignes.reduce((s, l) => s + l.sec, 0);
        expect(sec).toBeCloseTo((48 * 60 + prol * 300) * 5, -1);
        expect(lignes.filter((l) => l.titulaire)).toHaveLength(5);
        for (const l of lignes) {
          expect(l.pts).toBe(2 * l.fgm + l.tpm + l.ftm);
          expect(l.fgm).toBeLessThanOrEqual(l.fga);
          expect(l.pf).toBeLessThanOrEqual(6);
        }
      }
      expect(r.quartsDom.reduce((a, b) => a + b, 0)).toBe(r.scoreDom);
    }
  });

  it(`les moyennes par équipe sont proches de la ${LIGUE} réelle`, () => {
    const rng = new Aleatoire(2026);
    const t = { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, fta: 0, ftm: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0 };
    let n = 0;
    for (let i = 0; i < 300; i++) {
      const r = simulerMatch(equipe(ids[i % 30]), equipe(ids[(i * 7 + 3) % 30]), rng, opts);
      if (r.domicile === r.exterieur) continue;
      n += 2;
      for (const l of r.box) {
        t.pts += l.pts;
        t.fgm += l.fgm;
        t.fga += l.fga;
        t.tpm += l.tpm;
        t.tpa += l.tpa;
        t.fta += l.fta;
        t.ftm += l.ftm;
        t.reb += l.oreb + l.dreb;
        t.ast += l.ast;
        t.stl += l.stl;
        t.blk += l.blk;
        t.tov += l.tov;
      }
    }
    expect(t.pts / n).toBeGreaterThan(108);
    expect(t.pts / n).toBeLessThan(122);
    expect(t.fgm / t.fga).toBeGreaterThan(0.44);
    expect(t.fgm / t.fga).toBeLessThan(0.5);
    expect(t.tpm / t.tpa).toBeGreaterThan(0.33);
    expect(t.tpm / t.tpa).toBeLessThan(0.39);
    expect(t.tpa / n).toBeGreaterThan(30);
    expect(t.tpa / n).toBeLessThan(42);
    expect(t.ftm / t.fta).toBeGreaterThan(0.72);
    expect(t.ftm / t.fta).toBeLessThan(0.82);
    expect(t.fta / n).toBeGreaterThan(17);
    expect(t.fta / n).toBeLessThan(26);
    expect(t.reb / n).toBeGreaterThan(40);
    expect(t.reb / n).toBeLessThan(50);
    expect(t.ast / n).toBeGreaterThan(23);
    expect(t.ast / n).toBeLessThan(30);
    expect(t.stl / n).toBeGreaterThan(6);
    expect(t.stl / n).toBeLessThan(10);
    expect(t.blk / n).toBeGreaterThan(3.5);
    expect(t.blk / n).toBeLessThan(6.5);
    expect(t.tov / n).toBeGreaterThan(11);
    expect(t.tov / n).toBeLessThan(17);
  });

  it('le hasard existe : une équipe nettement plus faible gagne parfois, mais pas trop souvent', () => {
    // Équipe A : une équipe portée par sa star ; équipe B : la même, privée de ses 2 meilleurs joueurs.
    const base = joueurs.filter((j) => j.equipeId === 'MIA').sort((a, b) => b.general - a.general);
    const affaiblie = base.slice(2);
    const rng = new Aleatoire(99);
    let victoiresFaible = 0;
    // Taux réel ≈ 9-11 % (mesuré sur 6 000 matchs) : 1 000 matchs et une marge, pour ne pas dépendre du tirage.
    const N = 1000;
    for (let i = 0; i < N; i++) {
      const domFort = i % 2 === 0;
      const fort = { equipeId: 'MIA', joueurs: base };
      const faible = { equipeId: 'MIA', joueurs: affaiblie };
      const r = simulerMatch(domFort ? fort : faible, domFort ? faible : fort, rng, opts);
      const faibleGagne = domFort ? r.scoreExt > r.scoreDom : r.scoreDom > r.scoreExt;
      if (faibleGagne) victoiresFaible++;
    }
    expect(victoiresFaible / N).toBeGreaterThan(0.07);
    expect(victoiresFaible / N).toBeLessThan(0.45);
  });

  it('la fatigue et la forme pèsent sur le résultat', () => {
    const base = joueurs.filter((j) => j.equipeId === 'MIA');
    const enFeu: Joueur[] = base.map((j) => ({ ...j, forme: 8, moral: 85 }));
    const aplat: Joueur[] = base.map((j) => ({ ...j, forme: -8, moral: 35 }));
    const rng = new Aleatoire(5);
    let ecart = 0;
    for (let i = 0; i < 200; i++) {
      const r = simulerMatch({ equipeId: 'MIA', joueurs: enFeu }, { equipeId: 'MIA', joueurs: aplat, backToBack: true }, rng, opts);
      ecart += r.scoreDom - r.scoreExt;
    }
    expect(ecart / 200).toBeGreaterThan(3);
  });

  it('le cinq de départ contient au moins un arrière et un intérieur', () => {
    for (const id of ids) {
      const cinq = choisirCinq(joueurs.filter((j) => j.equipeId === id));
      expect(cinq).toHaveLength(5);
      expect(cinq.some((j) => j.poste === 'PG' || j.poste === 'SG')).toBe(true);
      expect(cinq.some((j) => j.poste === 'PF' || j.poste === 'C')).toBe(true);
    }
  });
});

describe('tactiques', () => {
  it('le cinq et les minutes choisis par le coach sont respectés', async () => {
    const { chargerJoueurs } = await import('./donnees');
    const { simulerMatch } = await import('./match');
    const { Aleatoire } = await import('./rng');
    const tous = chargerJoueurs();
    const bos = tous.filter((j) => j.equipeId === 'BOS').sort((a, b) => a.general - b.general);
    const mia = tous.filter((j) => j.equipeId === 'MIA');
    const cinq = bos.slice(0, 5).map((j) => j.id); // les 5 moins bien notés titulaires
    const minutes = Object.fromEntries(bos.map((j, i) => [j.id, i < 5 ? 36 : i < 9 ? 15 : 0]));
    const r = simulerMatch(
      {
        equipeId: 'BOS',
        joueurs: bos,
        tactique: { rythme: 'normal', attaque: 'equilibre', volume3: 'normal', defense: 'individuelle', priseADeux: false, cinq, minutes },
      },
      { equipeId: 'MIA', joueurs: mia },
      new Aleatoire(3),
      { id: 't', jour: 0, phase: 'saison' },
    );
    const lignes = r.box.filter((l) => l.equipeId === 'BOS');
    for (const id of cinq) expect(lignes.find((l) => l.joueurId === id)!.titulaire).toBe(true);
    const minutesDe = (id: string) => lignes.find((l) => l.joueurId === id)!.sec / 60;
    expect(minutesDe(cinq[0])).toBeGreaterThan(28);
    expect(minutesDe(bos[bos.length - 1].id)).toBeLessThan(6);
  });
});
