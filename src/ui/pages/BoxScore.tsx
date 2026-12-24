import { villeParNom } from '../../moteur/etranger';
import { salleDe } from '../../moteur/salles';
import { equipeParId, formaterDate, trouverResultat } from '../../moteur/saison';
import type { Equipe, LigneStats } from '../../moteur/types';
import { Carte, Logo, NomJoueur, minutes, nomComplet, useJeu } from '../commun';
import { TableQuarts } from '../TableQuarts';
import { StatsEquipesLive, totaux } from './DirectStats';

/** Bandeau d'une équipe au-dessus de ses stats : couleurs du club, nom, lieu et score. */
export function BandeauEquipe({ equipe, lieu, score, gagne }: { equipe: Equipe; lieu: string; score: number; gagne: boolean }) {
  return (
    <header
      className="bx-bandeau"
      style={{ background: `linear-gradient(90deg, ${equipe.couleurs[0]}, ${equipe.couleurs[0]}22 75%)`, borderColor: equipe.couleurs[1] }}
    >
      <Logo equipe={equipe} taille={38} />
      <div>
        <h2>{nomComplet(equipe)}</h2>
        <span>{lieu}</span>
      </div>
      <strong className={gagne ? 'gagne' : ''}>{score}</strong>
    </header>
  );
}

const COLONNES = 15;

function TableEquipe({ lignes }: { lignes: LigneStats[] }) {
  const joues = lignes.filter((l) => l.sec > 0).sort((a, b) => b.sec - a.sec);
  const absents = lignes.filter((l) => l.sec <= 0);
  const groupes: [string, LigneStats[]][] = [
    ['Cinq de départ', joues.filter((l) => l.titulaire)],
    ['Banc', joues.filter((l) => !l.titulaire)],
  ];
  const total = totaux(lignes);
  const meilleur = Math.max(...joues.map((l) => l.pts));
  const p = (a: number, b: number) => (b ? ((a / b) * 100).toFixed(1) : '–');
  return (
    <>
      <div className="table-defile">
        <table className="bx-table">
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
              <th>F.</th>
              <th>+/-</th>
            </tr>
          </thead>
          {groupes.map(([titre, liste]) => (
            <tbody key={titre}>
              <tr className="bx-groupe">
                <td className="gauche" colSpan={COLONNES}>
                  {titre}
                </td>
              </tr>
              {liste.map((l) => (
                <tr key={l.joueurId}>
                  <td className="gauche">
                    <NomJoueur id={l.joueurId} />
                  </td>
                  <td className="bx-min">{minutes(l.sec)}</td>
                  <td className={`bx-pts ${l.pts === meilleur ? 'meilleur' : ''}`}>{l.pts}</td>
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
                  <td className={l.pm > 0 ? 'bx-plus' : l.pm < 0 ? 'bx-moins' : ''}>{l.pm > 0 ? `+${l.pm}` : l.pm}</td>
                </tr>
              ))}
            </tbody>
          ))}
          <tbody className="bx-total">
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
      {absents.length > 0 && (
        <p className="bx-absents">
          <span>N’ont pas joué :</span>{' '}
          {absents.map((l, i) => (
            <span key={l.joueurId}>
              {i > 0 && ', '}
              <NomJoueur id={l.joueurId} />
            </span>
          ))}
        </p>
      )}
    </>
  );
}

export function BoxScore({ id }: { id: string }) {
  const { ligue } = useJeu();
  const trouve = trouverResultat(ligue, id);
  if (!trouve) return <div className="vide">Match introuvable.</div>;
  const r = trouve.r;
  const dom = equipeParId(ligue, r.domicile);
  const ext = equipeParId(ligue, r.exterieur);
  const lignesExt = r.box.filter((l) => l.equipeId === r.exterieur);
  const lignesDom = r.box.filter((l) => l.equipeId === r.domicile);
  const libellePhase = { saison: 'Saison régulière', playin: 'Play-in', playoffs: 'Playoffs' }[r.phase];

  return (
    <div className="bx">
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
        <div className="bx-resume">
          <div>
            <div className="table-defile">
              <TableQuarts ext={ext} dom={dom} quartsExt={r.quartsExt} quartsDom={r.quartsDom} scoreExt={r.scoreExt} scoreDom={r.scoreDom} />
            </div>
            {r.affluence !== undefined && (
              <div className="sous-titre" style={{ marginTop: 6 }}>
                {salleDe(ligue, r.domicile).nom} · {r.affluence.toLocaleString('fr-FR')} spectateurs
                {r.affluence >= salleDe(ligue, r.domicile).capacite ? ' (guichets fermés)' : ''}
              </div>
            )}
            {r.lieu && (
              <div className="sous-titre" style={{ marginTop: 6 }}>
                Match joué à {r.lieu}
                {villeParNom(r.lieu) ? ` (${villeParNom(r.lieu)!.salle}, ${villeParNom(r.lieu)!.places.toLocaleString('fr-FR')} spectateurs)` : ''}, sur terrain
                neutre
              </div>
            )}
            {r.audience !== undefined && (
              <div className="sous-titre" style={{ marginTop: 2 }}>
                {r.chaine} · {r.audience.toFixed(2).replace('.', ',')} million{r.audience >= 2 ? 's' : ''} de téléspectateurs
              </div>
            )}
            {r.faits.length > 0 && (
              <ul className="sous-titre bx-faits">
                {r.faits.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            )}
          </div>
          <StatsEquipesLive a={totaux(lignesExt)} b={totaux(lignesDom)} nomA={ext.nom} nomB={dom.nom} />
        </div>
      </Carte>
      {(
        [
          [ext, lignesExt, r.scoreExt, r.scoreDom, 'Extérieur'],
          [dom, lignesDom, r.scoreDom, r.scoreExt, r.lieu ? 'Terrain neutre' : 'Domicile'],
        ] as [Equipe, LigneStats[], number, number, string][]
      ).map(([e, lignes, pour, contre, lieu]) => (
        <section key={e.id} className="carte bx-equipe">
          <BandeauEquipe equipe={e} lieu={lieu} score={pour} gagne={pour > contre} />
          <TableEquipe lignes={lignes} />
        </section>
      ))}
    </div>
  );
}
