import { describe, expect, it } from 'vitest';
import { interet, MAJORITE, preparerReunionAnnuelle, proposer, reunionAnnuelle, tenirReunionAnnuelle, valeurActuelle, voter } from './commissaire';
import { jourDeadline } from './trades';
import { nouvellePartie, ouvrirIntersaison, simulerJour } from './saison';

describe('réunion annuelle du commissaire', () => {
  it('chaque équipe vote selon son intérêt', () => {
    const l = nouvellePartie('BOS', 51);
    // Une équipe en reconstruction aime l'ancienne loterie, un contender non.
    expect(interet(l, 'loterie', 'ancien', 'reconstruction', 28, 30)).toBeGreaterThan(0);
    expect(interet(l, 'loterie', 'ancien', 'contender', 2, 30)).toBeLessThan(0);
    // Supprimer le play-in : les équipes de la « bulle » sont contre.
    expect(interet(l, 'playin', 'non', 'milieu', 9, 30)).toBeLessThan(-0.5);
    // Raccourcir la saison coûte des recettes.
    expect(interet(l, 'format', 'courte', 'milieu', 15, 30)).toBeLessThan(0);
  });

  it('se prépare l’été, accepte ma proposition, applique les règles adoptées', () => {
    const l = nouvellePartie('BOS', 52);
    expect(preparerReunionAnnuelle(l)).toBeNull(); // pas pendant la saison
    while (l.phase !== 'terminee') simulerJour(l);
    ouvrirIntersaison(l);
    const r = reunionAnnuelle(l)!;
    expect(r.propositions.length).toBeLessThanOrEqual(2);
    const cleLibre = (['deadline', 'playin', 'loterie', 'format'] as const).find((c) => !r.propositions.some((p) => p.cle === c))!;
    const valeur = cleLibre === 'deadline' ? '0.72' : cleLibre === 'playin' ? 'non' : cleLibre === 'loterie' ? '321' : 'courte';
    expect(proposer(l, cleLibre, valeur)).toBeNull();
    expect(proposer(l, cleLibre, valeur)).not.toBeNull(); // une seule proposition
    r.propositions.forEach((p) => voter(l, p.id, true));
    // On force l'adoption de la deadline pour vérifier son effet.
    const avant = jourDeadline(l);
    tenirReunionAnnuelle(l);
    expect(r.tenue).toBe(true);
    for (const p of r.propositions) {
      expect(p.pour!.length + p.contre!.length).toBe(l.equipes.length);
      expect(p.pour).toContain('BOS');
      expect(p.adoptee).toBe(p.pour!.length >= Math.ceil(l.equipes.length * MAJORITE));
      if (p.adoptee) expect(valeurActuelle(l, p.cle)).toBe(p.valeur);
    }
    l.reglages!.deadline = 0.72;
    expect(jourDeadline(l)).toBeGreaterThan(avant);
    expect(l.actualites!.some((a) => a.titre.startsWith('Réunion des propriétaires'))).toBe(true);
  }, 30000);

  it('sans play-in, les 8 premiers vont directement en playoffs', () => {
    const l = nouvellePartie('BOS', 53);
    l.reglages!.playin = false;
    while (l.phase === 'saison') simulerJour(l);
    expect(l.phase).toBe('playoffs');
    expect(l.playin).toHaveLength(0);
    expect(l.series.filter((s) => s.tour === 1)).toHaveLength(8);
  }, 30000);
});
