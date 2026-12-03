import { describe, expect, it } from 'vitest';
import { genererAffiches, genererCalendrier } from './calendrier';
import { EQUIPES_SOURCE } from './donnees';
import { Aleatoire } from './rng';

describe('calendrier', () => {
  const affiches = genererAffiches(EQUIPES_SOURCE);

  it('1230 matchs, 82 par équipe dont 41 à domicile', () => {
    expect(affiches).toHaveLength(1230);
    for (const e of EQUIPES_SOURCE) {
      expect(affiches.filter((m) => m.domicile === e.id || m.exterieur === e.id)).toHaveLength(82);
      expect(affiches.filter((m) => m.domicile === e.id)).toHaveLength(41);
    }
  });

  it('respecte la répartition NBA : 4 matchs par adversaire de division, 2 contre l’autre conférence', () => {
    const bos = EQUIPES_SOURCE.find((e) => e.id === 'BOS')!;
    const compte = (adv: string) => affiches.filter((m) => (m.domicile === 'BOS' && m.exterieur === adv) || (m.domicile === adv && m.exterieur === 'BOS')).length;
    for (const e of EQUIPES_SOURCE) {
      if (e.id === 'BOS') continue;
      if (e.division === bos.division) expect(compte(e.id)).toBe(4);
      else if (e.conference === bos.conference) expect([3, 4]).toContain(compte(e.id));
      else expect(compte(e.id)).toBe(2);
    }
  });

  it('une équipe ne joue jamais deux fois le même jour ni trois jours de suite', () => {
    const cal = genererCalendrier(EQUIPES_SOURCE, new Aleatoire(7));
    expect(cal).toHaveLength(1230);
    for (const e of EQUIPES_SOURCE) {
      const jours = cal.filter((m) => m.domicile === e.id || m.exterieur === e.id).map((m) => m.jour).sort((a, b) => a - b);
      expect(new Set(jours).size).toBe(82);
      for (let i = 2; i < jours.length; i++) expect(jours[i] - jours[i - 2]).toBeGreaterThan(2);
    }
    const dernier = Math.max(...cal.map((m) => m.jour));
    expect(dernier).toBeGreaterThan(150);
    expect(dernier).toBeLessThan(200);
  });
});
