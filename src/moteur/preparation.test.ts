import { describe, expect, it } from 'vitest';
import { genererCalendrier } from './calendrier';
import { EQUIPES_SOURCE } from './donnees';
import { equipesExpansion, realigner, VEGAS_PAR_DEFAUT } from './expansion';
import { Aleatoire } from './rng';
import { campPossible, invitables, organiserCamp, signerInvite } from './trainingcamp';
import {
  coupEnvoi,
  enPreparation,
  etapesPreparation,
  jouerMatchsPresaison,
  nouvellePartie,
  passerEtape,
  prochaineEtape,
  rencontrerProprio,
  simulerJours,
} from './saison';

const ligue32 = () => nouvellePartie('LVG', 99, {}, undefined, { format: 'courte', expansion: { annee: 2027, versEst: 'MEM', vegas: VEGAS_PAR_DEFAUT } });

describe('préparation de la saison', () => {
  it('avec l’expansion : draft d’expansion, camp, présaison, réunion, puis coup d’envoi ; rien ne sort avant', () => {
    const l = ligue32();
    expect(l.equipes).toHaveLength(32);
    expect(enPreparation(l)).toBe(true);
    expect(etapesPreparation(l).map((e) => e.id)).toEqual(['expansion', 'proprio', 'camp', 'presaison', 'reunion', 'effectif', 'coupEnvoi']);
    expect(prochaineEtape(l)?.id).toBe('expansion');
    // Pas de pronostics ni de présaison tant que les effectifs ne sont pas faits.
    expect(l.previsions.some((p) => p.saison === l.saison)).toBe(false);
    expect(l.presaison).toBeUndefined();
    jouerMatchsPresaison(l); // la draft d'expansion est d'abord bouclée
    expect(l.expansion!.terminee).toBe(true);
    expect(Object.values(l.joueurs).filter((j) => j.equipeId === 'LVG').length).toBeGreaterThanOrEqual(14);
    expect(l.presaison?.matchs).toHaveLength(4);
    expect(prochaineEtape(l)?.id).toBe('proprio');
    rencontrerProprio(l);
    expect(['developper', 'playin']).toContain(l.proprio!.objectif); // une franchise neuve ne vise pas le titre
    passerEtape(l, 'camp');
    passerEtape(l, 'reunion');
    expect(prochaineEtape(l)?.id).toBe('coupEnvoi');
    coupEnvoi(l);
    expect(enPreparation(l)).toBe(false);
    // Pas de match pour toi le soir du coup d'envoi.
    expect(l.calendrier.some((m) => m.jour === 0 && (m.domicile === 'LVG' || m.exterieur === 'LVG'))).toBe(false);
    expect(l.previsions.some((p) => p.saison === l.saison)).toBe(true);
  });

  it('le training camp se fait aussi avant la première saison', () => {
    const l = nouvellePartie('DAL', 5);
    expect(campPossible(l)).toBeNull();
    const invites = invitables(l)
      .slice(0, 1)
      .map((j) => j.id);
    expect(organiserCamp(l, 'domicile', [], invites).ok).toBe(true);
    expect(etatsFaits(l)).toContain('camp');
    // Une place libre dans l'effectif pour signer l'invité.
    Object.values(l.joueurs)
      .filter((j) => j.equipeId === 'DAL' && j.contrat?.type !== 'twoWay')
      .sort((a, b) => a.general - b.general)[0].equipeId = 'FA';
    expect(signerInvite(l, invites[0])).toBeNull();
    coupEnvoi(l);
    expect(campPossible(l)).not.toBeNull();
  });

  it('si on simule directement, le coup d’envoi se fait tout seul', () => {
    const l = ligue32();
    simulerJours(l, 3);
    expect(enPreparation(l)).toBe(false);
    expect(l.expansion!.terminee).toBe(true);
    expect(Object.keys(l.resultats).length).toBeGreaterThan(0);
  });
});

describe('calendrier aéré', () => {
  it('saison de 65 matchs à 32 équipes : de fin octobre à mi-avril, peu de back-to-back', () => {
    const eq = EQUIPES_SOURCE.map((e) => ({ ...e }));
    eq.push(...equipesExpansion(VEGAS_PAR_DEFAUT));
    realigner(eq, 'MEM');
    const cal = genererCalendrier(eq, new Aleatoire(3), 0, 'courte');
    const jours: Record<string, number[]> = {};
    for (const m of cal) for (const id of [m.domicile, m.exterieur]) (jours[id] ??= []).push(m.jour);
    let b2b = 0;
    for (const l of Object.values(jours)) {
      expect(l).toHaveLength(65);
      l.sort((a, b) => a - b);
      for (let i = 1; i < l.length; i++) if (l[i] - l[i - 1] === 1) b2b++;
    }
    expect(Math.max(...cal.map((m) => m.jour))).toBeGreaterThan(155);
    expect(b2b / 32).toBeLessThan(13);
  });
});

function etatsFaits(l: ReturnType<typeof nouvellePartie>) {
  return etapesPreparation(l)
    .filter((e) => e.faite)
    .map((e) => e.id);
}
