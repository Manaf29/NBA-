import { expect, it } from 'vitest';
import { migrerLigue, nouvellePartie } from './saison';

it('une partie commencée sous l’ancien nom passe à NLB, sans toucher au reste', () => {
  const ligue = nouvellePartie('BOS', 3);
  delete ligue.nomLigueAJour;
  ligue.notifications = [{ ...(ligue.notifications?.[0] ?? {}), titre: 'Finales PBL : PBLX', texte: 'Champion PBL.' } as never];
  migrerLigue(ligue);
  expect(ligue.notifications[0].titre).toBe('Finales NLB : PBLX');
  expect(ligue.notifications[0].texte).toBe('Champion NLB.');
});
