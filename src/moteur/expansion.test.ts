import { describe, expect, it } from 'vitest';
import { genererAffichesFormat, type FormatSaison } from './calendrier';
import { coachParDefaut } from './coach';
import { EQUIPES_SOURCE } from './donnees';
import { VEGAS_PAR_DEFAUT, choisirExpansion, disponiblesExpansion, equipeAuChoix, equipesExpansion, realigner } from './expansion';
import { effectif, matchsSaison, nouvellePartie, terminerExpansion } from './saison';
import type { Equipe } from './types';

describe('formats de saison', () => {
  const ligue32 = (): Equipe[] => {
    const e: Equipe[] = [...EQUIPES_SOURCE.map((x) => ({ ...x })), ...equipesExpansion(VEGAS_PAR_DEFAUT)];
    realigner(e, 'MIN');
    return e;
  };
  const attendus: Record<FormatSaison, [number, number]> = { nba: [82, 82], courte: [64, 65], foot: [58, 62], conference: [28, 30] };
  for (const f of Object.keys(attendus) as FormatSaison[])
    it(`${f} : même nombre de matchs pour tous, domicile et extérieur équilibrés`, () => {
      for (const [equipes, cible] of [
        [EQUIPES_SOURCE, attendus[f][0]],
        [ligue32(), attendus[f][1]],
      ] as const) {
        const n: Record<string, number> = {};
        const dom: Record<string, number> = {};
        for (const m of genererAffichesFormat(equipes as Equipe[], f)) {
          n[m.domicile] = (n[m.domicile] ?? 0) + 1;
          n[m.exterieur] = (n[m.exterieur] ?? 0) + 1;
          dom[m.domicile] = (dom[m.domicile] ?? 0) + 1;
        }
        for (const e of equipes) {
          expect(n[e.id]).toBe(cible);
          expect(Math.abs(dom[e.id] * 2 - cible)).toBeLessThanOrEqual(1);
        }
      }
    });
});

describe('expansion', () => {
  it('32 équipes, 16 par conférence, draft d’expansion selon les règles', () => {
    const l = nouvellePartie('LVG', 4, {}, coachParDefaut(), {
      format: 'foot',
      expansion: { annee: 2027, versEst: 'MIN', vegas: { nom: 'Mirage', couleurs: ['#000000', '#ffd700'], symbole: '🎲' } },
    });
    expect(l.equipes).toHaveLength(32);
    expect(l.equipes.filter((e) => e.conference === 'Est')).toHaveLength(16);
    expect(l.equipes.find((e) => e.id === 'MIN')!.conference).toBe('Est');
    expect(l.equipes.find((e) => e.id === 'LVG')!.nom).toBe('Mirage');
    expect(matchsSaison(l)).toBe(62);
    // Je choisis quand c'est mon tour : jamais un joueur protégé.
    if (equipeAuChoix(l) !== 'LVG') choisirExpansion(l, disponiblesExpansion(l)[0].id);
    const dispo = disponiblesExpansion(l);
    for (const j of dispo) expect(l.expansion!.protections[j.equipeId]).not.toContain(j.id);
    choisirExpansion(l, dispo[0].id);
    terminerExpansion(l);
    expect(l.expansion!.terminee).toBe(true);
    const parEquipe = (id: string) => l.expansion!.choix.filter((c) => c.equipeId === id).length;
    expect(parEquipe('LVG')).toBe(14);
    expect(parEquipe('SEA')).toBe(14);
    const depuis = l.expansion!.choix.map((c) => c.depuis);
    expect(new Set(depuis).size).toBe(depuis.length); // un joueur au plus par équipe
    expect(effectif(l, 'LVG').length).toBeGreaterThanOrEqual(14);
    expect(l.choix.some((c) => c.origine === 'SEA')).toBe(true);
  });
});
