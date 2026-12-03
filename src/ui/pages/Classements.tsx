import { useMemo, useState } from 'react';
import { classementConference, classementDivision, type LigneClassement } from '../../moteur/classement';
import type { Conference } from '../../moteur/types';
import { Carte, NomEquipe, f1, useJeu } from '../commun';

function Tableau({ lignes, zones }: { lignes: LigneClassement[]; zones: boolean }) {
  const { ligue } = useJeu();
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th className="gauche">Équipe</th>
            <th>V</th>
            <th>D</th>
            <th>%</th>
            <th>Écart</th>
            <th className="masque-mobile">Dom.</th>
            <th className="masque-mobile">Ext.</th>
            <th className="masque-mobile">Conf.</th>
            <th className="masque-mobile">Div.</th>
            <th>10 der.</th>
            <th>Série</th>
            <th className="masque-mobile">Pts +</th>
            <th className="masque-mobile">Pts −</th>
            <th>Diff.</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => {
            const mj = l.v + l.d;
            const sep = zones && (l.rang === 6 || l.rang === 10);
            return (
              <tr key={l.equipeId} className={`${l.equipeId === ligue.equipeJoueur ? 'moi' : ''} ${sep ? 'separateur' : ''}`}>
                <td>{l.rang}</td>
                <td className="gauche">
                  <NomEquipe id={l.equipeId} court />
                </td>
                <td>{l.v}</td>
                <td>{l.d}</td>
                <td>{mj ? l.pct.toFixed(3).replace(/^0/, '') : '–'}</td>
                <td>{l.ecart === 0 ? '–' : l.ecart.toFixed(1)}</td>
                <td className="masque-mobile">{l.domV}-{l.domD}</td>
                <td className="masque-mobile">{l.extV}-{l.extD}</td>
                <td className="masque-mobile">{l.confV}-{l.confD}</td>
                <td className="masque-mobile">{l.divV}-{l.divD}</td>
                <td>{l.derniers10}</td>
                <td>{l.serie || '–'}</td>
                <td className="masque-mobile">{mj ? f1(l.ptsPour / mj) : '–'}</td>
                <td className="masque-mobile">{mj ? f1(l.ptsContre / mj) : '–'}</td>
                <td style={{ color: l.ptsPour >= l.ptsContre ? 'var(--vert)' : 'var(--rouge)' }}>
                  {mj ? (l.ptsPour - l.ptsContre > 0 ? '+' : '') + f1((l.ptsPour - l.ptsContre) / mj) : '–'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Classements() {
  const { ligue, version } = useJeu();
  const [mode, setMode] = useState<'conference' | 'division'>('conference');
  const resultats = useMemo(() => Object.values(ligue.resultats), [ligue, version]);
  const confs: Conference[] = ['Est', 'Ouest'];
  const divisions = (conf: Conference) => [...new Set(ligue.equipes.filter((e) => e.conference === conf).map((e) => e.division))].sort();

  return (
    <div>
      <div className="onglets">
        <button className={`btn ${mode === 'conference' ? 'actif' : ''}`} onClick={() => setMode('conference')}>
          Conférences
        </button>
        <button className={`btn ${mode === 'division' ? 'actif' : ''}`} onClick={() => setMode('division')}>
          Divisions
        </button>
      </div>
      {mode === 'conference' ? (
        <div style={{ display: 'grid', gap: 16 }}>
          {confs.map((c) => (
            <Carte key={c} titre={`Conférence ${c}`}>
              <Tableau lignes={classementConference(ligue.equipes, resultats, c)} zones />
              <p className="sous-titre">
                1 à 6 : qualifiés pour les playoffs · 7 à 10 : play-in · Départage : confrontations directes, bilan en
                conférence, différence de points.
              </p>
            </Carte>
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {confs.flatMap((c) =>
            divisions(c).map((d) => (
              <Carte key={d} titre={`Division ${d} (${c})`}>
                <Tableau lignes={classementDivision(ligue.equipes, resultats, d)} zones={false} />
              </Carte>
            )),
          )}
        </div>
      )}
    </div>
  );
}
