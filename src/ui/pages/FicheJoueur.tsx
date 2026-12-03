import { ATTRIBUTS } from '../../moteur/notes';
import { moyennes } from '../../moteur/stats';
import { Carte, NomEquipe, Note, couleurNote, f1, pct, useJeu } from '../commun';

export function FicheJoueur({ id }: { id: string }) {
  const { ligue } = useJeu();
  const j = ligue.joueurs[id];
  if (!j) return <div className="vide">Joueur introuvable.</div>;
  const groupes = [...new Set(ATTRIBUTS.map((a) => a.groupe))];
  const saison = ligue.stats.saison[id] ? moyennes(ligue.stats.saison[id]) : null;
  const po = ligue.stats.playoffs[id] ? moyennes(ligue.stats.playoffs[id]) : null;
  const r = j.reference;

  const ligneStats = (titre: string, m: ReturnType<typeof moyennes> | null) =>
    m && (
      <tr>
        <td className="gauche">{titre}</td>
        <td>{m.mj}</td>
        <td>{f1(m.min)}</td>
        <td>{f1(m.pts)}</td>
        <td>{f1(m.reb)}</td>
        <td>{f1(m.ast)}</td>
        <td>{f1(m.stl)}</td>
        <td>{f1(m.blk)}</td>
        <td>{f1(m.tov)}</td>
        <td>{pct(m.fgPct)}</td>
        <td>{pct(m.tpPct)}</td>
        <td>{pct(m.ftPct)}</td>
      </tr>
    );

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <h1 style={{ margin: 0 }}>{j.nom}</h1>
            <div className="sous-titre" style={{ marginBottom: 6 }}>
              {j.poste} · {j.age} ans · {(j.taille / 100).toFixed(2).replace('.', ',')} m
            </div>
            <NomEquipe id={j.equipeId} />
          </div>
          <div className="stat-cle">
            <div>
              <strong>
                <Note valeur={j.general} />
              </strong>
              <span>Note générale</span>
            </div>
            <div>
              <strong>
                <Note valeur={j.potentiel} />
              </strong>
              <span>Potentiel (estimé)</span>
            </div>
            <div>
              <strong>{j.forme > 0 ? '+' : ''}{f1(j.forme)}</strong>
              <span>Forme</span>
            </div>
            <div>
              <strong>{Math.round(j.moral)}</strong>
              <span>Moral</span>
            </div>
          </div>
        </div>
        {j.blessure && (
          <p>
            <span className="badge rouge">Blessé</span> {j.blessure.nom}, encore {j.blessure.joursRestants} jour(s).
          </p>
        )}
      </Carte>
      <Carte titre="Attributs">
        <div className="attributs">
          {groupes.map((g) => (
            <div key={g}>
              <h3>{g}</h3>
              {ATTRIBUTS.filter((a) => a.groupe === g).map((a) => {
                const v = j.attributs[a.cle];
                return (
                  <div key={a.cle} className="attribut">
                    <span>{a.nom}</span>
                    <strong style={{ color: couleurNote(v), textAlign: 'right' }}>{v}</strong>
                    <div className="jauge">
                      <div style={{ width: `${v}%`, background: couleurNote(v) }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </Carte>
      <Carte titre="Statistiques">
        <div className="table-defile">
          <table>
            <thead>
              <tr>
                <th className="gauche"></th>
                <th>MJ</th>
                <th>Min</th>
                <th>Pts</th>
                <th>Rbd</th>
                <th>Pd</th>
                <th>Int</th>
                <th>Ctr</th>
                <th>BP</th>
                <th>TR%</th>
                <th>3P%</th>
                <th>LF%</th>
              </tr>
            </thead>
            <tbody>
              {ligneStats('Saison en cours', saison)}
              {ligneStats('Playoffs', po)}
              <tr>
                <td className="gauche sous-titre">Référence réelle</td>
                <td>–</td>
                <td>{f1(r.min)}</td>
                <td>{f1(r.pts)}</td>
                <td>{f1(r.reb)}</td>
                <td>{f1(r.pas)}</td>
                <td>{f1(r.int)}</td>
                <td>{f1(r.ctr)}</td>
                <td>{f1(r.bp)}</td>
                <td>{f1(r.fg)}</td>
                <td>{r.pct3 ? f1(r.pct3) : '–'}</td>
                <td>{f1(r.lf)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="sous-titre">La « référence réelle » correspond aux moyennes des dernières saisons qui ont servi à calculer les notes.</p>
      </Carte>
    </div>
  );
}
