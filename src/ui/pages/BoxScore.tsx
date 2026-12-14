import { villeParNom } from '../../moteur/etranger';
import { salleDe } from '../../moteur/salles';
import { equipeParId, formaterDate, trouverResultat } from '../../moteur/saison';
import type { LigneStats } from '../../moteur/types';
import { Carte, Logo, NomEquipe, NomJoueur, minutes, nomComplet, useJeu } from '../commun';

function TableEquipe({ lignes }: { lignes: LigneStats[] }) {
  const joues = [...lignes].sort((a, b) => Number(b.titulaire) - Number(a.titulaire) || b.sec - a.sec);
  const total = lignes.reduce(
    (t, l) => {
      for (const k of ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf'] as const) t[k] += l[k];
      return t;
    },
    { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, oreb: 0, dreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0 },
  );
  const p = (a: number, b: number) => (b ? ((a / b) * 100).toFixed(1) : '–');
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">Joueur</th>
            <th>Min</th>
            <th>Pts</th>
            <th>Tirs</th>
            <th>3 pts</th>
            <th>LF</th>
            <th>Ro</th>
            <th>Rd</th>
            <th>Rbd</th>
            <th>Pd</th>
            <th>Int</th>
            <th>Ctr</th>
            <th>BP</th>
            <th>F</th>
            <th>+/-</th>
          </tr>
        </thead>
        <tbody>
          {joues.map((l, i) => (
            <tr key={l.joueurId} className={i === 4 ? 'separateur' : ''}>
              <td className="gauche">
                <NomJoueur id={l.joueurId} />
              </td>
              {l.sec > 0 ? (
                <>
                  <td>{minutes(l.sec)}</td>
                  <td>
                    <strong>{l.pts}</strong>
                  </td>
                  <td>
                    {l.fgm}-{l.fga}
                  </td>
                  <td>
                    {l.tpm}-{l.tpa}
                  </td>
                  <td>
                    {l.ftm}-{l.fta}
                  </td>
                  <td>{l.oreb}</td>
                  <td>{l.dreb}</td>
                  <td>{l.oreb + l.dreb}</td>
                  <td>{l.ast}</td>
                  <td>{l.stl}</td>
                  <td>{l.blk}</td>
                  <td>{l.tov}</td>
                  <td>{l.pf}</td>
                  <td>{l.pm > 0 ? `+${l.pm}` : l.pm}</td>
                </>
              ) : (
                <td colSpan={14} className="gauche sous-titre">
                  N'a pas joué (choix du coach)
                </td>
              )}
            </tr>
          ))}
          <tr>
            <td className="gauche">
              <strong>Total</strong>
            </td>
            <td></td>
            <td>
              <strong>{total.pts}</strong>
            </td>
            <td>
              {total.fgm}-{total.fga} <span className="sous-titre">{p(total.fgm, total.fga)}%</span>
            </td>
            <td>
              {total.tpm}-{total.tpa} <span className="sous-titre">{p(total.tpm, total.tpa)}%</span>
            </td>
            <td>
              {total.ftm}-{total.fta} <span className="sous-titre">{p(total.ftm, total.fta)}%</span>
            </td>
            <td>{total.oreb}</td>
            <td>{total.dreb}</td>
            <td>{total.oreb + total.dreb}</td>
            <td>{total.ast}</td>
            <td>{total.stl}</td>
            <td>{total.blk}</td>
            <td>{total.tov}</td>
            <td>{total.pf}</td>
            <td></td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function BoxScore({ id }: { id: string }) {
  const { ligue } = useJeu();
  const trouve = trouverResultat(ligue, id);
  if (!trouve) return <div className="vide">Match introuvable.</div>;
  const r = trouve.r;
  const dom = equipeParId(ligue, r.domicile);
  const ext = equipeParId(ligue, r.exterieur);
  const periodes = r.quartsDom.map((_, i) => (i < 4 ? `Q${i + 1}` : r.quartsDom.length > 5 ? `P${i - 3}` : 'Prol.'));
  const libellePhase = { saison: 'Saison régulière', playin: 'Play-in', playoffs: 'Playoffs' }[r.phase];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div className="sous-titre" style={{ textAlign: 'center' }}>
          {trouve.libelle ?? libellePhase} · {trouve.date ?? formaterDate(ligue, r.jour)}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, margin: '10px 0', flexWrap: 'wrap' }}>
          <div style={{ textAlign: 'center' }}>
            <Logo equipe={ext} taille={52} />
            <div>{nomComplet(ext)}</div>
          </div>
          <div style={{ fontSize: 34, fontWeight: 800 }}>
            <span style={{ opacity: r.scoreExt > r.scoreDom ? 1 : 0.55 }}>{r.scoreExt}</span>
            <span style={{ margin: '0 10px', color: 'var(--texte-2)' }}>–</span>
            <span style={{ opacity: r.scoreDom > r.scoreExt ? 1 : 0.55 }}>{r.scoreDom}</span>
          </div>
          <div style={{ textAlign: 'center' }}>
            <Logo equipe={dom} taille={52} />
            <div>{nomComplet(dom)}</div>
          </div>
        </div>
        <div className="table-defile">
          <table style={{ maxWidth: 520, margin: '0 auto' }}>
            <thead>
              <tr>
                <th className="gauche"></th>
                {periodes.map((p) => (
                  <th key={p}>{p}</th>
                ))}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {[
                [r.exterieur, r.quartsExt, r.scoreExt],
                [r.domicile, r.quartsDom, r.scoreDom],
              ].map(([eq, q, s]) => (
                <tr key={eq as string}>
                  <td className="gauche">
                    <NomEquipe id={eq as string} court />
                  </td>
                  {(q as number[]).map((x, i) => (
                    <td key={i}>{x}</td>
                  ))}
                  <td>
                    <strong>{s as number}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {r.affluence !== undefined && (
          <div className="sous-titre" style={{ marginTop: 6 }}>
            🏟️ {salleDe(ligue, r.domicile).nom} · {r.affluence.toLocaleString('fr-FR')} spectateurs
            {r.affluence >= salleDe(ligue, r.domicile).capacite ? ' (guichets fermés)' : ''}
          </div>
        )}
        {r.lieu && (
          <div className="sous-titre" style={{ marginTop: 6 }}>
            🌍 Match joué à {r.lieu}
            {villeParNom(r.lieu) ? ` (${villeParNom(r.lieu)!.salle}, ${villeParNom(r.lieu)!.places.toLocaleString('fr-FR')} spectateurs)` : ''}, sur terrain
            neutre
          </div>
        )}
        {r.audience !== undefined && (
          <div className="sous-titre" style={{ marginTop: 2 }}>
            📺 {r.chaine} · {r.audience.toFixed(2).replace('.', ',')} million{r.audience >= 2 ? 's' : ''} de téléspectateurs
          </div>
        )}
        {r.faits.length > 0 && (
          <ul className="sous-titre" style={{ marginBottom: 0 }}>
            {r.faits.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        )}
      </Carte>
      <Carte titre={`${nomComplet(ext)} (extérieur)`}>
        <TableEquipe lignes={r.box.filter((l) => l.equipeId === r.exterieur)} />
      </Carte>
      <Carte titre={`${nomComplet(dom)} (domicile)`}>
        <TableEquipe lignes={r.box.filter((l) => l.equipeId === r.domicile)} />
      </Carte>
    </div>
  );
}
