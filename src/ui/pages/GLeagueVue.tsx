import { LIGUE, LIGUE_DEV } from '../../moteur/marque';
import { classementGLeague, etatGLeague, joueursGLeague, nomAffilie } from '../../moteur/gleague';
import { nomSaison } from '../../moteur/saison';
import { BoutonsEffectif } from '../DecisionsEffectif';
import { Carte, NomEquipe, NomJoueur, f1, useJeu } from '../commun';

export function GLeagueVue() {
  const { ligue } = useJeu();
  const e = etatGLeague(ligue);
  const moi = ligue.equipeJoueur;
  const classement = classementGLeague(ligue);
  const mes = joueursGLeague(ligue, moi);
  const leaders = Object.entries(e.stats)
    .filter(([id, l]) => ligue.joueurs[id] && l.mj >= 5)
    .sort((a, b) => b[1].pts / b[1].mj - a[1].pts / a[1].mj)
    .slice(0, 10);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte titre={`${nomAffilie(ligue, moi)} (ton équipe de ${LIGUE_DEV})`}>
        {mes.length === 0 ? (
          <p className="sous-titre">
            Aucun de tes joueurs n’y joue en ce moment. Envoie un jeune en {LIGUE_DEV} depuis sa fiche ou l’entraînement ; tes two-way y jouent aussi.
          </p>
        ) : (
          <div className="table-defile">
            <table>
              <thead>
                <tr>
                  <th className="gauche">Joueur</th>
                  <th>Note</th>
                  <th>MJ</th>
                  <th>PTS</th>
                  <th>RBD</th>
                  <th>PD</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {mes.map((j) => {
                  const l = e.stats[j.id];
                  return (
                    <tr key={j.id}>
                      <td className="gauche">
                        <NomJoueur id={j.id} /> {j.contrat?.type === 'twoWay' && <span className="sous-titre">(two-way)</span>}
                        {!j.contrat && <span className="sous-titre">(sans contrat pro)</span>}
                      </td>
                      <td>{j.general}</td>
                      <td>{l?.mj ?? 0}</td>
                      <td>{l?.mj ? f1(l.pts / l.mj) : '–'}</td>
                      <td>{l?.mj ? f1(l.reb / l.mj) : '–'}</td>
                      <td>{l?.mj ? f1(l.ast / l.mj) : '–'}</td>
                      <td>{(!j.contrat || j.contrat.type === 'twoWay') && <BoutonsEffectif j={j} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Carte>
      <div className="deux-colonnes">
        <Carte titre={`Classement ${LIGUE_DEV} ${nomSaison(ligue.saison)}`}>
          <table>
            <tbody>
              {classement.map((l, i) => (
                <tr key={l.equipeId} className={l.equipeId === moi ? 'moi' : undefined}>
                  <td>{i + 1}</td>
                  <td className="gauche">
                    {nomAffilie(ligue, l.equipeId)}{' '}
                    <span className="sous-titre">
                      (<NomEquipe id={l.equipeId} court lien={false} />)
                    </span>
                  </td>
                  <td>
                    {l.v}-{l.d}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Carte>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          {e.playoffs && (
            <Carte titre="Playoffs">
              <ul className="liste-simple">
                {e.playoffs.map((m, i) => (
                  <li key={i}>
                    <span className="sous-titre">{m.tour} · </span>
                    <strong style={{ fontWeight: m.sa > m.sb ? 700 : 400 }}>{nomAffilie(ligue, m.a)}</strong> {m.sa}-{m.sb} {nomAffilie(ligue, m.b)}
                  </li>
                ))}
              </ul>
              {e.champion && (
                <p>
                  Champion : <strong>{nomAffilie(ligue, e.champion)}</strong>
                </p>
              )}
            </Carte>
          )}
          <Carte titre={`Meilleurs marqueurs (joueurs ${LIGUE} en ${LIGUE_DEV})`}>
            <ol className="liste-simple">
              {leaders.map(([id, l]) => (
                <li key={id}>
                  <NomJoueur id={id} /> <span className="sous-titre">({nomAffilie(ligue, l.equipeId)})</span> : {f1(l.pts / l.mj)} pts
                </li>
              ))}
            </ol>
          </Carte>
          {e.palmares.length > 0 && (
            <Carte titre="Palmarès">
              <ul className="liste-simple">
                {[...e.palmares].reverse().map((p) => (
                  <li key={p.saison}>
                    {nomSaison(p.saison)} : <strong>{nomAffilie(ligue, p.champion)}</strong>
                    {p.mvp && <span className="sous-titre"> · meilleur marqueur : {p.mvp}</span>}
                  </li>
                ))}
              </ul>
            </Carte>
          )}
        </div>
      </div>
    </div>
  );
}
