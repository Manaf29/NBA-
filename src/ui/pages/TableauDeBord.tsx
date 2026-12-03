import { useMemo } from 'react';
import { classementConference } from '../../moteur/classement';
import { effectif, equipeParId, formaterDate, matchsJouesMax, nomSaison } from '../../moteur/saison';
import { leaders } from '../../moteur/stats';
import { Carte, LigneMatch, NomEquipe, NomJoueur, f1, nomComplet, useJeu } from '../commun';

export function TableauDeBord() {
  const { ligue, version, aller } = useJeu();
  const moi = ligue.equipeJoueur;
  const equipe = equipeParId(ligue, moi);

  const donnees = useMemo(() => {
    const resultats = Object.values(ligue.resultats);
    const conf = classementConference(ligue.equipes, resultats, equipe.conference);
    const maLigne = conf.find((l) => l.equipeId === moi)!;
    const mesMatchs = ligue.calendrier
      .filter((m) => m.domicile === moi || m.exterieur === moi)
      .sort((a, b) => a.jour - b.jour);
    const joues = mesMatchs.filter((m) => ligue.resultats[m.id]);
    const aVenir = mesMatchs.filter((m) => !ligue.resultats[m.id]);
    const matchsJoues = matchsJouesMax(ligue);
    return { conf, maLigne, joues: joues.slice(-5).reverse(), aVenir: aVenir.slice(0, 5), matchsJoues };
  }, [version, ligue]);

  const { conf, maLigne, joues, aVenir, matchsJoues } = donnees;
  const blesses = effectif(ligue, moi).filter((j) => j.blessure);
  const champion = ligue.champion;

  return (
    <div className="grille">
      {champion && (
        <Carte titre={`🏆 Champion ${nomSaison(ligue.saison)}`}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            <NomEquipe id={champion} />
          </div>
          <p className="sous-titre">
            {champion === moi ? 'Félicitations, tes joueurs sont champions NBA !' : 'Lance la saison suivante depuis le bouton en haut.'}
          </p>
        </Carte>
      )}
      <Carte titre={nomComplet(equipe)}>
        <div className="stat-cle">
          <div>
            <strong>
              {maLigne.v}-{maLigne.d}
            </strong>
            <span>Bilan</span>
          </div>
          <div>
            <strong>{maLigne.rang}e</strong>
            <span>Conf. {equipe.conference}</span>
          </div>
          <div>
            <strong>{maLigne.derniers10}</strong>
            <span>10 derniers</span>
          </div>
          <div>
            <strong>{maLigne.serie || '–'}</strong>
            <span>Série</span>
          </div>
          <div>
            <strong>{maLigne.v + maLigne.d ? f1((maLigne.ptsPour - maLigne.ptsContre) / (maLigne.v + maLigne.d)) : '–'}</strong>
            <span>Écart moyen</span>
          </div>
        </div>
        <h3 style={{ marginTop: 14 }}>Infirmerie</h3>
        {blesses.length === 0 ? (
          <div className="vide">Aucun blessé.</div>
        ) : (
          blesses.map((j) => (
            <div key={j.id}>
              <NomJoueur id={j.id} /> — {j.blessure!.nom} ({j.blessure!.joursRestants} j)
            </div>
          ))
        )}
      </Carte>

      <Carte titre="Prochains matchs">
        {aVenir.length === 0 && <div className="vide">Aucun match programmé.</div>}
        {aVenir.map((m) => (
          <LigneMatch key={m.id} dom={m.domicile} ext={m.exterieur} etiquette={formaterDate(ligue, m.jour, true)} />
        ))}
      </Carte>

      <Carte titre="Derniers résultats">
        {joues.length === 0 && <div className="vide">La saison n'a pas encore commencé : clique sur « Jour suivant ».</div>}
        {joues.map((m) => (
          <LigneMatch key={m.id} dom={m.domicile} ext={m.exterieur} resultat={ligue.resultats[m.id]} etiquette={formaterDate(ligue, m.jour, true)} />
        ))}
      </Carte>

      <Carte
        titre={`Conférence ${equipe.conference}`}
        actions={
          <button className="btn-lien" onClick={() => aller({ page: 'classements' })}>
            Tout voir
          </button>
        }
      >
        <table>
          <tbody>
            {conf.slice(0, 10).map((l) => (
              <tr key={l.equipeId} className={l.equipeId === moi ? 'moi' : ''}>
                <td>{l.rang}</td>
                <td className="gauche">
                  <NomEquipe id={l.equipeId} court />
                </td>
                <td>
                  {l.v}-{l.d}
                </td>
                <td>{l.ecart === 0 ? '–' : l.ecart.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Carte>

      <Carte
        titre="Leaders de la ligue"
        actions={
          <button className="btn-lien" onClick={() => aller({ page: 'leaders' })}>
            Tout voir
          </button>
        }
      >
        {(['pts', 'reb', 'ast'] as const).map((cat) => {
          const top = leaders(ligue.stats.saison, cat, matchsJoues, 3);
          return (
            <div key={cat} style={{ marginBottom: 8 }}>
              <div className="sous-titre">{{ pts: 'Points', reb: 'Rebonds', ast: 'Passes' }[cat]}</div>
              {top.length === 0 && <div className="vide">Pas encore de stats.</div>}
              {top.map((m) => (
                <div key={m.joueurId} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    <NomJoueur id={m.joueurId} /> <span className="sous-titre">{m.equipeId}</span>
                  </span>
                  <strong>{f1(m[cat])}</strong>
                </div>
              ))}
            </div>
          );
        })}
      </Carte>
    </div>
  );
}
