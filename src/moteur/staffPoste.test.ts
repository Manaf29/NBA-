import { LIGUE_DEV } from './marque';
import { describe, expect, it } from 'vitest';
import { changerPoste, noteAuPoste } from './staff';
import { nouvellePartie } from './saison';

describe('changer un membre du staff de poste', () => {
  it(`promotion de l’assistant ${LIGUE_DEV} : il garde presque toute sa note, échange avec le coach, et il est content`, () => {
    const l = nouvellePartie('BOS', 3);
    const a = l.staff.find((x) => x.role === 'assistantGLeague')!;
    const c = l.staff.find((x) => x.role === 'coachGLeague')!;
    const avant = a.satisfaction ?? 60;
    expect(noteAuPoste(a, 'coachGLeague')).toBeGreaterThan(noteAuPoste(a, 'financier'));
    expect(changerPoste(l, a.id, 'coachGLeague', 1e9)).toBeNull();
    const a2 = l.staff.find((x) => x.id === a.id)!;
    expect(a2.role).toBe('coachGLeague');
    expect(a2.satisfaction).toBeGreaterThan(avant);
    expect(l.staff.find((x) => x.id === c.id)!.role).toBe('assistantGLeague');
    expect(l.staff.filter((x) => x.role === 'coachGLeague')).toHaveLength(1);
  });
});
