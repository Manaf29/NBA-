import { describe, expect, it } from 'vitest';
import { absentsDuPlan, chargerPlan, enregistrerPlan, plansTactiques, supprimerPlan } from './plansTactiques';
import { nouvellePartie } from './saison';
import { TACTIQUE_DEFAUT } from './tactiques';

describe('plans tactiques', () => {
  it('enregistre, recharge et nettoie les joueurs partis', () => {
    const l = nouvellePartie('BOS', 3);
    const mes = Object.values(l.joueurs).filter((j) => j.equipeId === 'BOS');
    const cinq = mes.slice(0, 5).map((j) => j.id);
    const t = { ...TACTIQUE_DEFAUT, rythme: 'rapide' as const, cinq, minutes: { [cinq[0]]: 36 }, finDeMatch: cinq };
    expect(enregistrerPlan(l, 'Small ball', t).ok).toBe(true);
    expect(enregistrerPlan(l, '  ', t).ok).toBe(false);
    // même nom : remplacement, pas de doublon
    enregistrerPlan(l, 'small ball', { ...t, rythme: 'lent' });
    expect(plansTactiques(l)).toHaveLength(1);
    enregistrerPlan(l, 'Défense', { ...TACTIQUE_DEFAUT, defense: 'zone23' });
    // le titulaire n°1 est échangé
    l.joueurs[cinq[0]].equipeId = 'LAL';
    expect(absentsDuPlan(l, plansTactiques(l)[0])).toEqual([cinq[0]]);
    const r = chargerPlan(l, 'small ball');
    expect(r.ok).toBe(true);
    const actuelle = l.tactiques!.BOS;
    expect(actuelle.rythme).toBe('lent');
    expect(actuelle.cinq).toHaveLength(4);
    expect(actuelle.minutes).toBeUndefined();
    expect(actuelle.finDeMatch).not.toContain(cinq[0]);
    // le plan enregistré n'est pas modifié par le chargement
    expect(plansTactiques(l)[0].tactique.cinq).toHaveLength(5);
    supprimerPlan(l, 'small ball');
    expect(plansTactiques(l).map((p) => p.nom)).toEqual(['Défense']);
  });
});
