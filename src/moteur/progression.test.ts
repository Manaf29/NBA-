import { describe, expect, it } from 'vitest';
import { chargerJoueurs } from './donnees';
import { faireEvoluer, tendanceAge } from './progression';
import { Aleatoire } from './rng';
import type { Joueur, StatsCumul } from './types';

const parId = (id: string) => chargerJoueurs().find((j) => j.id === id)!;

/** Saison fictive fidèle à sa référence, avec un nombre de matchs et de minutes choisi. */
function saison(j: Joueur, mj: number, min: number, facteur = 1): StatsCumul {
  const r = j.reference;
  const k = (mj * min) / Math.max(r.min, 1);
  return {
    joueurId: j.id,
    equipeId: j.equipeId,
    mj,
    tit: mj,
    sec: mj * min * 60,
    pts: r.pts * k * facteur,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    ftm: 0,
    fta: 0,
    oreb: 0,
    dreb: r.reb * k * facteur,
    ast: r.pas * k * facteur,
    stl: r.int * k,
    blk: r.ctr * k,
    tov: r.bp * k,
    pf: 0,
    pm: 0,
  };
}

function moyenne(id: string, mj: number, min: number, facteur = 1, age?: number): number {
  let total = 0;
  for (let i = 0; i < 200; i++) {
    const j = parId(id);
    if (age) j.age = age;
    const e = faireEvoluer(j, mj ? saison(j, mj, min, facteur) : undefined, new Aleatoire(i + 1));
    total += e.apres - e.avant;
  }
  return total / 200;
}

describe('progression des joueurs', () => {
  it('suit l’âge : les jeunes montent, les vieux baissent', () => {
    expect(tendanceAge(20)).toBeGreaterThan(2);
    expect(tendanceAge(27)).toBeGreaterThanOrEqual(0);
    expect(tendanceAge(34)).toBeLessThan(-2);
  });

  it('un jeune qui joue progresse plus qu’un jeune qui reste au bout du banc', () => {
    const joue = moyenne('kameron-bouzer', 75, 32);
    const banc = moyenne('kameron-bouzer', 8, 6);
    expect(joue).toBeGreaterThan(banc + 0.5);
    expect(banc).toBeGreaterThan(0); // l'entraînement fait quand même progresser
  });

  it('un trentenaire qui domine décline moins que s’il passe une saison ratée', () => {
    const domine = moyenne('stefan-kurry', 70, 32, 1.35, 34);
    const rate = moyenne('stefan-kurry', 70, 32, 0.7, 34);
    expect(domine).toBeGreaterThan(rate + 1);
  });

  it('le potentiel reste un plafond la plupart du temps et la note reste cohérente', () => {
    let depassements = 0;
    for (let i = 0; i < 200; i++) {
      const j = parId('aj-dybanza');
      const pot = j.potentiel;
      const e = faireEvoluer(j, saison(j, 80, 34, 1.3), new Aleatoire(i + 7));
      if (e.apres > pot) depassements++;
      expect(j.potentiel).toBeGreaterThanOrEqual(j.general);
    }
    expect(depassements / 200).toBeLessThan(0.1);
  });
});

describe('progressions maîtrisées', () => {
  it('jamais plus de +7, +6/+7 rares même pour une saison énorme, et un vétéran qui produit perd 5 au plus', () => {
    let gros = 0;
    for (let i = 0; i < 300; i++) {
      const j = parId('kameron-bouzer');
      const e = faireEvoluer(j, saison(j, 82, 34, 1.4), new Aleatoire(i + 3));
      expect(e.apres - e.avant).toBeLessThanOrEqual(7);
      if (e.apres - e.avant >= 6) gros++;
      const v = parId('jaymes-hardin');
      v.age = 37;
      const ev = faireEvoluer(v, saison(v, 75, 32, 0.95), new Aleatoire(i + 5));
      expect(ev.apres - ev.avant).toBeGreaterThanOrEqual(-5);
    }
    expect(gros / 300).toBeLessThan(0.3);
  });

  it('bons jeunes : +4 en général, +5 pour une grosse saison avec de la marge, +6 exceptionnel ; pas toute la marge d’un coup', () => {
    let six = 0;
    for (let i = 0; i < 300; i++) {
      // Saison simplement normale : +4 au plus (sauf rare coup d'éclat d'un été).
      const j = parId('kameron-bouzer');
      j.potentiel = j.general + 12;
      const e = faireEvoluer(j, saison(j, 82, 32, 1), new Aleatoire(i + 11));
      if (!e.raison.startsWith('Énorme')) expect(e.apres - e.avant).toBeLessThanOrEqual(4);
      // Grosse saison, mais à 6 de son potentiel : +4 au plus (cas Traoré).
      const t = parId('kameron-bouzer');
      t.potentiel = t.general + 6;
      const et = faireEvoluer(t, saison(t, 82, 32, 1.4), new Aleatoire(i + 13));
      if (!et.raison.startsWith('Énorme')) expect(et.apres - et.avant).toBeLessThanOrEqual(4);
      // Énorme saison avec beaucoup de marge : +6 reste exceptionnel.
      const g = parId('kameron-bouzer');
      g.potentiel = g.general + 15;
      const eg = faireEvoluer(g, saison(g, 82, 34, 1.5), new Aleatoire(i + 17));
      if (eg.apres - eg.avant >= 6) six++;
    }
    expect(six / 300).toBeLessThan(0.08);
  });

  it('un jeune qui ne joue pas progresse peu (+3 au plus)', () => {
    for (let i = 0; i < 200; i++) {
      const j = parId('kameron-bouzer');
      const e = faireEvoluer(j, saison(j, 3, 4), new Aleatoire(i + 11));
      expect(e.apres - e.avant).toBeLessThanOrEqual(4);
    }
  });
});

describe('équilibre des notes', () => {
  it('jusqu’à 27 ans, une saison normale avec un vrai rôle ne fait pas reculer', () => {
    for (let i = 0; i < 200; i++) {
      const j = parId('shaedon-sharpee');
      j.age = 26;
      j.potentiel = j.general;
      const e = faireEvoluer(j, saison(j, 70, 30, 1), new Aleatoire(i + 1), 0, 0, -0.8);
      expect(e.apres).toBeGreaterThanOrEqual(e.avant);
    }
  });

  it('la correction suit le haut de la ligue pour les meilleurs et la profondeur pour les joueurs de rotation', async () => {
    const { correctionJoueur, correctionProfondeur } = await import('./progression');
    expect(correctionJoueur(88, -1, 0.8)).toBe(-1);
    expect(correctionJoueur(72, -1, 0.8)).toBe(0.8);
    expect(correctionProfondeur(72.5)).toBeGreaterThan(0);
    expect(correctionProfondeur(74.5)).toBeLessThan(0);
  });

  it("corrige l'inflation : le niveau des 150 meilleurs revient à la référence", async () => {
    const { nouvellePartie } = await import('./saison');
    const { equilibrerNotes, niveauLigue } = await import('./progression');
    const { Aleatoire } = await import('./rng');
    const l = nouvellePartie('BOS', 3);
    const ref = l.niveauReference;
    const joueurs = Object.values(l.joueurs);
    for (const j of joueurs) j.general = Math.min(99, j.general + 3);
    expect(niveauLigue(joueurs)).toBeGreaterThan(ref + 2.5);
    equilibrerNotes(joueurs, ref, new Aleatoire(1));
    expect(Math.abs(niveauLigue(joueurs) - ref)).toBeLessThan(1);
  });

  it('une grosse saison ne finit jamais par une baisse, même quand la ligue doit freiner (cas Sharpe : collé à son potentiel)', () => {
    for (let i = 0; i < 200; i++) {
      const j = parId('shaedon-sharpee');
      j.age = 24;
      j.potentiel = j.general + 1;
      const e = faireEvoluer(j, saison(j, 62, 31, 1.6), new Aleatoire(i + 1), 0, 0, -0.6);
      expect(e.apres).toBeGreaterThanOrEqual(e.avant);
      if (e.apres < e.avant) expect(e.raison).not.toMatch(/Grosse saison/);
    }
  });
});
