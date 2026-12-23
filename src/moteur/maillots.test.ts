import { describe, expect, it } from 'vitest';
import { candidatsMaillot, journeeMaillots, maillotsApresRetraites, maillotsRetires, retirerMaillot } from './maillots';
import { nouvellePartie, simulerJours, type Ligue } from './saison';
import { designerFranchise, franchisePlayer, revoirFranchisePlayers } from './trades';

const ligue: Ligue = nouvellePartie('CLE', 4242);
simulerJours(ligue, 30);

describe('maillots retirés', () => {
  it('les vrais maillots retirés de chaque club', () => {
    expect(maillotsRetires(ligue, 'CHI').some((m) => m.numero === '23' && m.nom === 'Michael Jordon')).toBe(true);
    expect(maillotsRetires(ligue, 'LAL').filter((m) => m.nom === 'Kobe Briant')).toHaveLength(2);
  });

  it('LeBron prend sa retraite : cérémonies chez les Lakerz et le Heet, et ton club (Cleveland) décide', () => {
    const l: Ligue = structuredClone(ligue);
    const lebron = l.joueurs['lebrun-jaymes'];
    const avant = { ...l.joueurs };
    l.retraites.push({ joueurId: lebron.id, nom: lebron.nom, saison: l.saison, age: lebron.age, equipeId: lebron.equipeId, general: lebron.general });
    delete l.joueurs[lebron.id];
    maillotsApresRetraites(l, l.retraites.slice(-1), avant);
    const prevues = l.maillots!.prevues.map((c) => c.equipeId).sort();
    expect(prevues).toEqual(['LAL', 'MIA']);
    // Le jour venu, la cérémonie a lieu.
    l.saison++;
    l.jour = 200;
    journeeMaillots(l);
    expect(maillotsRetires(l, 'LAL').some((m) => m.nom === 'LeBrun Jaymes' && m.ceremonie)).toBe(true);
    // Cleveland, c'est toi : il apparaît parmi les candidats.
    const c = candidatsMaillot(l).find((x) => x.joueurId === 'lebrun-jaymes');
    expect(c?.numero).toBe('23');
    retirerMaillot(l, 'lebrun-jaymes', false);
    expect(maillotsRetires(l, 'CLE').some((m) => m.nom === 'LeBrun Jaymes')).toBe(true);
    expect(candidatsMaillot(l).some((x) => x.joueurId === 'lebrun-jaymes')).toBe(false);
  });
});

describe('franchise player', () => {
  it('pas imposé pour ton club ; l’IA en désigne seulement quand elle a une vraie star ou un gros potentiel', () => {
    const l: Ligue = structuredClone(ligue);
    expect(franchisePlayer(l, 'CLE')).toBeNull();
    revoirFranchisePlayers(l);
    const avec = l.equipes.filter((e) => franchisePlayer(l, e.id)).length;
    expect(avec).toBeGreaterThan(8);
    expect(avec).toBeLessThan(l.equipes.length - 3);
    const star = Object.values(l.joueurs)
      .filter((j) => j.equipeId === 'CLE')
      .sort((a, b) => b.general - a.general)[0];
    const moral = star.moral;
    designerFranchise(l, star.id);
    expect(franchisePlayer(l, 'CLE')?.id).toBe(star.id);
    expect(star.moral).toBeGreaterThan(moral);
    revoirFranchisePlayers(l); // ton choix n'est jamais changé par la revue de l'IA
    expect(franchisePlayer(l, 'CLE')?.id).toBe(star.id);
    designerFranchise(l, null);
    expect(franchisePlayer(l, 'CLE')).toBeNull();
  });
});

describe('numéros des joueurs', () => {
  it('uniques dans chaque club, jamais un numéro retiré, et modifiables pour ton équipe', async () => {
    const { numeroDe, numerosRetiresClub, numerosPourJoueur, changerNumero } = await import('./maillots');
    const l: Ligue = structuredClone(ligue);
    expect(numeroDe(l.joueurs['lebrun-jaymes'])).toBe('23');
    for (const e of l.equipes) {
      const nums = Object.values(l.joueurs)
        .filter((j) => j.equipeId === e.id)
        .map((j) => numeroDe(j));
      expect(new Set(nums).size).toBe(nums.length);
      const retires = numerosRetiresClub(l, e.id);
      for (const n of nums) expect(retires.has(n)).toBe(false);
    }
    const moi = Object.values(l.joueurs).find((j) => j.equipeId === 'CLE')!;
    const grille = numerosPourJoueur(l, moi.id);
    const libre = grille.find((n) => n.etat === 'libre')!;
    expect(changerNumero(l, moi.id, libre.numero)).toBeNull();
    expect(numeroDe(moi)).toBe(libre.numero);
    const pris = grille.find((n) => n.etat === 'pris');
    if (pris) expect(changerNumero(l, moi.id, pris.numero)).not.toBeNull();
    const autre = Object.values(l.joueurs).find((j) => j.equipeId === 'LAL')!;
    expect(changerNumero(l, autre.id, '99')).not.toBeNull();
  });
});
