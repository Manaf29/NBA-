import { useMemo, useState } from 'react';
import { ATTENTE_HOF, SEUIL_HOF } from '../../moteur/halloffame';
import { nomSaison } from '../../moteur/saison';
import { Carte, NomEquipe, NomJoueur, f1, useJeu } from '../commun';

type Onglet = 'palmares' | 'hof' | 'records';

/** Nom d'un joueur, même retraité (il n'est plus dans la ligue). */
function Joueur({ id, nom }: { id?: string; nom?: string }) {
  const { ligue } = useJeu();
  if (!id) return <>–</>;
  if (ligue.joueurs[id]) return <NomJoueur id={id} />;
  return <span>{nom ?? ligue.retraites.find((r) => r.joueurId === id)?.nom ?? id}</span>;
}

export function Histoire() {
  const { ligue } = useJeu();
  const [onglet, setOnglet] = useState<Onglet>('palmares');
  const gagnant = (saison: number, type: string) => (ligue.awards ?? []).find((a) => a.saison === saison && a.type === type)?.votes[0];

  const records = useMemo(() => {
    const cumul: Record<string, { pts: number; reb: number; ast: number; mj: number; saisons: number }> = {};
    const saisons: { id: string; saison: number; equipeId: string; pts: number; reb: number; ast: number; mj: number }[] = [];
    for (const [id, lignes] of Object.entries(ligue.carrieres ?? {})) {
      const c = (cumul[id] ??= { pts: 0, reb: 0, ast: 0, mj: 0, saisons: 0 });
      for (const l of lignes) {
        c.pts += l.pts * l.mj;
        c.reb += l.reb * l.mj;
        c.ast += l.ast * l.mj;
        c.mj += l.mj;
        c.saisons++;
        if (l.mj >= 50) saisons.push({ id, saison: l.saison, equipeId: l.equipeId, pts: l.pts, reb: l.reb, ast: l.ast, mj: l.mj });
      }
    }
    const top = (cle: 'pts' | 'reb' | 'ast') =>
      Object.entries(cumul)
        .sort((a, b) => b[1][cle] - a[1][cle])
        .slice(0, 10);
    const topSaison = (cle: 'pts' | 'reb' | 'ast') => [...saisons].sort((a, b) => b[cle] - a[cle]).slice(0, 10);
    return { top, topSaison };
  }, [ligue]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div className="onglets" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {(
          [
            ['palmares', 'Palmarès par saison'],
            ['hof', 'Hall of Fame'],
            ['records', 'Records'],
          ] as [Onglet, string][]
        ).map(([o, n]) => (
          <button key={o} className={`btn ${onglet === o ? 'actif' : ''}`} onClick={() => setOnglet(o)}>
            {n}
          </button>
        ))}
      </div>

      {onglet === 'palmares' && (
        <Carte titre="Palmarès de la ligue">
          {ligue.palmares.length === 0 ? (
            <p className="sous-titre">La première saison est en cours.</p>
          ) : (
            <div className="table-defile">
              <table>
                <thead>
                  <tr>
                    <th className="gauche">Saison</th>
                    <th className="gauche">Champion</th>
                    <th className="gauche">Finaliste</th>
                    <th className="gauche">MVP des Finales</th>
                    <th className="gauche">MVP</th>
                    <th className="gauche masque-mobile">DPOY</th>
                    <th className="gauche masque-mobile">Rookie de l’année</th>
                    <th className="gauche masque-mobile">Meilleur bilan</th>
                  </tr>
                </thead>
                <tbody>
                  {[...ligue.palmares].reverse().map((p) => (
                    <tr key={p.saison}>
                      <td className="gauche">{nomSaison(p.saison)}</td>
                      <td className="gauche">
                        🏆 <NomEquipe id={p.champion} />
                      </td>
                      <td className="gauche">
                        <NomEquipe id={p.finaliste} court />
                      </td>
                      <td className="gauche">
                        <Joueur id={p.mvpFinales} />
                      </td>
                      <td className="gauche">
                        <Joueur id={gagnant(p.saison, 'mvp')?.id} nom={gagnant(p.saison, 'mvp')?.nom} />
                      </td>
                      <td className="gauche masque-mobile">
                        <Joueur id={gagnant(p.saison, 'dpoy')?.id} nom={gagnant(p.saison, 'dpoy')?.nom} />
                      </td>
                      <td className="gauche masque-mobile">
                        <Joueur id={gagnant(p.saison, 'roy')?.id} nom={gagnant(p.saison, 'roy')?.nom} />
                      </td>
                      <td className="gauche masque-mobile">
                        <NomEquipe id={p.meilleurBilan} court />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Carte>
      )}

      {onglet === 'hof' && (
        <>
          <Carte titre="Hall of Fame">
            <p className="sous-titre">
              Éligible {ATTENTE_HOF} saisons après la retraite, élu avec {SEUIL_HOF} % des voix. Le palmarès réel d’avant la partie compte autant
              que celui gagné dans la partie.
            </p>
            {(ligue.hallOfFame ?? []).length === 0 ? (
              <p className="sous-titre">Aucun intronisé pour l’instant.</p>
            ) : (
              <div className="table-defile">
                <table>
                  <thead>
                    <tr>
                      <th className="gauche">Promotion</th>
                      <th className="gauche">Joueur</th>
                      <th className="gauche">Équipe</th>
                      <th>Voix</th>
                      <th className="gauche">Palmarès</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...(ligue.hallOfFame ?? [])].reverse().map((h) => (
                      <tr key={h.joueurId}>
                        <td className="gauche">{nomSaison(h.saison)}</td>
                        <td className="gauche">
                          <strong>{h.nom}</strong>
                        </td>
                        <td className="gauche">
                          <NomEquipe id={h.equipeId} court />
                        </td>
                        <td>{h.pct} %</td>
                        <td className="gauche sous-titre">{h.resume}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Carte>
          {(ligue.scrutinsHof ?? []).length > 0 && (
            <Carte titre={`Dernier scrutin (${nomSaison(ligue.scrutinsHof!.at(-1)!.saison)})`}>
              <ol className="liste-simple">
                {ligue.scrutinsHof!.at(-1)!.candidats.map((c) => (
                  <li key={c.joueurId}>
                    {c.elu ? '🏛️ ' : ''}
                    <strong>{c.nom}</strong> : {c.pct} % <span className="sous-titre">({c.annee === 1 ? '1re' : `${c.annee}e`} année sur le bulletin)</span>
                  </li>
                ))}
              </ol>
            </Carte>
          )}
        </>
      )}

      {onglet === 'records' && (
        <>
          <p className="sous-titre">Records établis depuis le début de la partie (saison régulière).</p>
          <div className="deux-colonnes">
            {(
              [
                ['pts', 'Points en carrière'],
                ['reb', 'Rebonds en carrière'],
                ['ast', 'Passes décisives en carrière'],
              ] as ['pts' | 'reb' | 'ast', string][]
            ).map(([cle, titre]) => (
              <Carte key={cle} titre={titre}>
                <ol className="liste-simple">
                  {records.top(cle).map(([id, c]) => (
                    <li key={id}>
                      <Joueur id={id} /> : <strong>{Math.round(c[cle]).toLocaleString('fr-FR')}</strong>{' '}
                      <span className="sous-titre">({c.saisons} saison{c.saisons > 1 ? 's' : ''})</span>
                    </li>
                  ))}
                </ol>
              </Carte>
            ))}
            {(
              [
                ['pts', 'Meilleures saisons : points par match'],
                ['reb', 'Meilleures saisons : rebonds par match'],
                ['ast', 'Meilleures saisons : passes par match'],
              ] as ['pts' | 'reb' | 'ast', string][]
            ).map(([cle, titre]) => (
              <Carte key={'s' + cle} titre={titre}>
                <ol className="liste-simple">
                  {records.topSaison(cle).map((l) => (
                    <li key={`${l.id}-${l.saison}`}>
                      <Joueur id={l.id} /> : <strong>{f1(l[cle])}</strong>{' '}
                      <span className="sous-titre">
                        ({nomSaison(l.saison)}, <NomEquipe id={l.equipeId} court lien={false} />)
                      </span>
                    </li>
                  ))}
                </ol>
              </Carte>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
