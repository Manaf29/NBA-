import type { Contrat } from '../moteur/contrats';

const TYPES: Record<Contrat['type'], string> = {
  rookie: 'Rookie',
  standard: '',
  max: 'Max',
  minimum: 'Minimum',
  twoWay: 'Two-way',
};

/** « 3 ans · Max · option joueur » */
export function libelleContrat(c?: Contrat): string {
  if (!c) return 'Agent libre';
  const morceaux = [`${c.annees} an${c.annees > 1 ? 's' : ''}`];
  if (TYPES[c.type]) morceaux.push(TYPES[c.type]);
  if (c.option) morceaux.push(c.option === 'joueur' ? 'option joueur' : 'option équipe');
  return morceaux.join(' · ');
}
