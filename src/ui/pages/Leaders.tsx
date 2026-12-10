import { useMemo, useState } from 'react';
import { matchsJouesMax } from '../../moteur/saison';
import { CATEGORIES, leaders, minimumMatchs, moyennes, totalSaison, type Moyennes } from '../../moteur/stats';
import { Carte, NomJoueur, f1, pct, useJeu } from '../commun';

type Colonne = { cle: keyof Moyennes; nom: string; fmt?: (x: number) => string };
const COLONNES: Colonne[] = [
  { cle: 'mj', nom: 'MJ', fmt: (x) => String(x) },
  { cle: 'min', nom: 'Min' },
  { cle: 'pts', nom: 'Pts' },
  { cle: 'reb', nom: 'Rbd' },
  { cle: 'ast', nom: 'Pd' },
  { cle: 'stl', nom: 'Int' },
  { cle: 'blk', nom: 'Ctr' },
  { cle: 'tov', nom: 'BP' },
  { cle: 'fgPct', nom: 'TR%', fmt: pct },
  { cle: 'tpm', nom: '3PM' },
  { cle: 'tpPct', nom: '3P%', fmt: pct },
  { cle: 'ftPct', nom: 'LF%', fmt: pct },
  { cle: 'tsPct', nom: 'TS%', fmt: pct },
  { cle: 'pm', nom: '+/-' },
];

export function Leaders() {
  const { ligue, version } = useJeu();
  const [source, setSource] = useState<'saison' | 'playoffs'>('saison');
  const [tri, setTri] = useState<keyof Moyennes>('pts');
  const [equipe, setEquipe] = useState<string>('');
  const [tous, setTous] = useState(false);
  // Top 5 par défaut, top 20 en cliquant sur « Voir le top 20 » (par catégorie ou partout).
  const [ouverts, setOuverts] = useState<string[]>([]);
  const basculer = (c: string) => setOuverts((o) => (o.includes(c) ? o.filter((x) => x !== c) : [...o, c]));
  const toutOuvert = ouverts.length >= 9;

  const stats = source === 'saison' ? ligue.stats.saison : ligue.stats.playoffs;
  const mj = source === 'saison' ? matchsJouesMax(ligue) : Math.max(0, ...Object.values(stats).map((s) => s.mj));

  const lignes = useMemo(() => {
    const min = tous || source === 'playoffs' ? 1 : minimumMatchs(mj);
    return Object.values(stats)
      .map(moyennes)
      .filter((m) => m.mj >= min && (!equipe || m.equipeId === equipe))
      .sort((a, b) => (b[tri] as number) - (a[tri] as number));
  }, [stats, tri, equipe, tous, mj, source, version]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="onglets">
        <button className={`btn ${source === 'saison' ? 'actif' : ''}`} onClick={() => setSource('saison')}>
          Saison régulière
        </button>
        <button className={`btn ${source === 'playoffs' ? 'actif' : ''}`} onClick={() => setSource('playoffs')}>
          Playoffs
        </button>
      </div>
      {source === 'saison' && (
        <div className="ligne-actions">
          <button className="btn" onClick={() => setOuverts(toutOuvert ? [] : CATEGORIES.slice(0, 9).map((c) => c.cle))}>
            {toutOuvert ? 'Revenir au top 5 partout' : 'Voir le top 20 partout'}
          </button>
        </div>
      )}
      {source === 'saison' && (
        <div className="grille">
          {CATEGORIES.slice(0, 9).map((c) => {
            const ouvert = ouverts.includes(c.cle);
            const top = leaders(stats, c.cle, mj, ouvert ? 20 : 5);
            return (
              <Carte
                key={c.cle}
                titre={c.nom}
                actions={
                  <button className="btn-lien" onClick={() => basculer(c.cle)}>
                    {ouvert ? 'Top 5' : 'Voir le top 20'}
                  </button>
                }
              >
                {top.length === 0 && <div className="vide">Pas encore assez de matchs.</div>}
                <table>
                  <tbody>
                    {top.map((m, i) => (
                      <tr key={m.joueurId}>
                        <td style={{ width: 20 }}>{i + 1}</td>
                        <td className="gauche">
                          <NomJoueur id={m.joueurId} /> <span className="sous-titre">{m.equipeId}</span>
                        </td>
                        <td>
                          <strong>{c.total ? totalSaison(m, c.cle) : c.pourcentage ? pct(m[c.cle]) : f1(m[c.cle])}</strong>
                          {c.total && <span className="sous-titre"> ({f1(m[c.cle])}/m)</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Carte>
            );
          })}
        </div>
      )}
      <Carte titre="Statistiques des joueurs (moyennes par match)">
        <div className="ligne-actions">
          <select className="btn" value={equipe} onChange={(e) => setEquipe(e.target.value)}>
            <option value="">Toutes les équipes</option>
            {[...ligue.equipes]
              .sort((a, b) => a.ville.localeCompare(b.ville))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.ville} {e.nom}
                </option>
              ))}
          </select>
          {source === 'saison' && (
            <label className="sous-titre">
              <input type="checkbox" checked={tous} onChange={(e) => setTous(e.target.checked)} /> Inclure les joueurs sous le minimum ({minimumMatchs(mj)}{' '}
              matchs)
            </label>
          )}
        </div>
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th className="gauche">Joueur</th>
                <th className="gauche">Éq.</th>
                {COLONNES.map((c) => (
                  <th key={c.cle} className={`triable ${tri === c.cle ? 'trie' : ''}`} onClick={() => setTri(c.cle)}>
                    {c.nom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lignes.slice(0, 200).map((m, i) => (
                <tr key={m.joueurId} className={m.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
                  <td>{i + 1}</td>
                  <td className="gauche">
                    <NomJoueur id={m.joueurId} />
                  </td>
                  <td className="gauche">{m.equipeId}</td>
                  {COLONNES.map((c) => (
                    <td key={c.cle}>{(c.fmt ?? f1)(m[c.cle] as number)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {lignes.length === 0 && <div className="vide">Aucune statistique pour l'instant.</div>}
        </div>
      </Carte>
    </div>
  );
}
