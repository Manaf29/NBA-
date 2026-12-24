import type { Equipe } from '../moteur/types';
import { Logo } from './commun';

/** Points par quart-temps des deux équipes (visiteur puis domicile). `null` : quart-temps pas encore commencé. */
export function TableQuarts({
  ext,
  dom,
  quartsExt,
  quartsDom,
  scoreExt,
  scoreDom,
  enCours,
}: {
  ext: Equipe;
  dom: Equipe;
  quartsExt: (number | null)[];
  quartsDom: (number | null)[];
  scoreExt: number;
  scoreDom: number;
  /** période en cours (match en direct), mise en avant */
  enCours?: number;
}) {
  const n = quartsDom.length;
  const periodes = quartsDom.map((_, i) => (i < 4 ? `Q${i + 1}` : n > 5 ? `P${i - 3}` : 'Prol.'));
  const lignes: [Equipe, (number | null)[], (number | null)[], number, boolean][] = [
    [ext, quartsExt, quartsDom, scoreExt, scoreExt > scoreDom],
    [dom, quartsDom, quartsExt, scoreDom, scoreDom > scoreExt],
  ];
  return (
    <table className="quarts" aria-label="Points par quart-temps">
      <thead>
        <tr>
          <th className="gauche">
            <span className="grand-ecran">Points par quart-temps</span>
          </th>
          {periodes.map((p, i) => (
            <th key={p} className={i === enCours ? 'en-cours' : ''}>
              {p}
            </th>
          ))}
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        {lignes.map(([e, q, autre, score, devant]) => (
          <tr key={e.id}>
            <td className="gauche">
              <span className="quarts-equipe">
                <Logo equipe={e} taille={20} />
                {e.nom}
              </span>
            </td>
            {q.map((x, i) => (
              <td key={i} className={`${i === enCours ? 'en-cours' : ''} ${x !== null && autre[i] !== null && x > autre[i]! ? 'gagne' : ''}`}>
                {x ?? '–'}
              </td>
            ))}
            <td className={`total ${devant ? 'devant' : ''}`}>{score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
