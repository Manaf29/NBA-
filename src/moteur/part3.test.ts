import { describe, expect, it } from 'vitest';
import { genererClasse } from './draft';
import { part3Attendue, recalerPart3 } from './notes';
import { Aleatoire } from './rng';
import { nouvellePartie } from './saison';

describe('habitudes de tir cohérentes avec les notes', () => {
  it('un prospect bon à 3 pts en tente (plus de copie d’un modèle qui ne tirait jamais)', () => {
    const l = nouvellePartie('BOS', 99);
    const classe = genererClasse(l, new Aleatoire(7));
    const shooteurs = classe.filter((p) => p.joueur.attributs.tir3 >= 72 && p.joueur.poste !== 'C');
    expect(shooteurs.length).toBeGreaterThan(3);
    for (const p of shooteurs) expect(p.joueur.tendances.part3).toBeGreaterThanOrEqual(part3Attendue(p.joueur.attributs.tir3, p.joueur.poste) * 0.6);
  });

  it('recalage : jamais moins de la moitié de la part attendue, sans toucher un vrai shooteur', () => {
    const base = { usage: 15, part3: 0, partCercle: 0.4, tauxLF: 0.2, creation: 3 };
    expect(recalerPart3(base, 76, 'SF').part3).toBeCloseTo(part3Attendue(76, 'SF') * 0.5);
    expect(recalerPart3({ ...base, part3: 0.6 }, 80, 'SG').part3).toBe(0.6);
  });
});
