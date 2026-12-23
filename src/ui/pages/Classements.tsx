import { useMemo } from 'react';
import { classementConference, classementDivision, classementLigue, type LigneClassement } from '../../moteur/classement';
import type { Conference } from '../../moteur/types';
import { Carte, NomEquipe, NomJoueur, f1, useEtatVue, useJeu } from '../commun';
import { Panneau } from '../panneau';

/** Points marqués et encaissés par match, puis la différence (meilleure attaque, meilleure défense). */
function ColonnesPoints() {
  return (
    <>
      <th title="Points marqués par match">Pts marqués</th>
      <th title="Points encaissés par match">Pts encaissés</th>
      <th title="Différence par match">Diff.</th>
    </>
  );
}

function CellulesPoints({ l }: { l: LigneClassement }) {
  const mj = l.v + l.d;
  return (
    <>
      <td>{mj ? f1(l.ptsPour / mj) : '–'}</td>
      <td>{mj ? f1(l.ptsContre / mj) : '–'}</td>
      <td style={{ color: l.ptsPour >= l.ptsContre ? 'var(--vert)' : 'var(--rouge)' }}>
        {mj ? (l.ptsPour - l.ptsContre > 0 ? '+' : '') + f1((l.ptsPour - l.ptsContre) / mj) : '–'}
      </td>
    </>
  );
}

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
            <ColonnesPoints />
            <th>10 der.</th>
            <th>Série</th>
            <th className="masque-mobile">Dom.</th>
            <th className="masque-mobile">Ext.</th>
            <th className="masque-mobile">Conf.</th>
            <th className="masque-mobile">Div.</th>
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
                <CellulesPoints l={l} />
                <td>{l.derniers10}</td>
                <td>{l.serie || '–'}</td>
                <td className="masque-mobile">
                  {l.domV}-{l.domD}
                </td>
                <td className="masque-mobile">
                  {l.extV}-{l.extD}
                </td>
                <td className="masque-mobile">
                  {l.confV}-{l.confD}
                </td>
                <td className="masque-mobile">
                  {l.divV}-{l.divD}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Classement de toute la ligue, en version compacte (à côté des conférences). */
function TableauLigue({ lignes }: { lignes: LigneClassement[] }) {
  const { ligue } = useJeu();
  const conf = (id: string) => ligue.equipes.find((e) => e.id === id)?.conference;
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th className="gauche">Équipe</th>
            <th>Conf.</th>
            <th>V</th>
            <th>D</th>
            <th>%</th>
            <th>Écart</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => (
            <tr key={l.equipeId} className={l.equipeId === ligue.equipeJoueur ? 'moi' : ''}>
              <td>{l.rang}</td>
              <td className="gauche">
                <NomEquipe id={l.equipeId} court />
              </td>
              <td className="sous-titre">{conf(l.equipeId)}</td>
              <td>{l.v}</td>
              <td>{l.d}</td>
              <td>{l.v + l.d ? l.pct.toFixed(3).replace(/^0/, '') : '–'}</td>
              <td>{l.ecart === 0 ? '–' : l.ecart.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Classements() {
  const { ligue, version } = useJeu();
  const [mode, setMode] = useEtatVue<'conference' | 'detail' | 'ligue' | 'division'>('mode-classement', 'conference');
  const resultats = useMemo(() => Object.values(ligue.resultats), [ligue, version]);
  const confs: Conference[] = ['Est', 'Ouest'];
  const divisions = (conf: Conference) => [...new Set(ligue.equipes.filter((e) => e.conference === conf).map((e) => e.division))].sort();

  return (
    <div>
      <div className="onglets">
        <button className={`btn ${mode === 'conference' ? 'actif' : ''}`} onClick={() => setMode('conference')}>
          Conférences
        </button>
        <button className={`btn ${mode === 'detail' ? 'actif' : ''}`} onClick={() => setMode('detail')}>
          Détaillé
        </button>
        <button className={`btn ${mode === 'ligue' ? 'actif' : ''}`} onClick={() => setMode('ligue')}>
          Ligue
        </button>
        <button className={`btn ${mode === 'division' ? 'actif' : ''}`} onClick={() => setMode('division')}>
          Divisions
        </button>
      </div>
      {mode === 'ligue' ? (
        <Carte titre="Classement de la ligue">
          <Tableau lignes={classementLigue(ligue.equipes, resultats)} zones={false} />
        </Carte>
      ) : mode === 'conference' ? (
        <div className="lg-grille">
          {confs.map((c) => (
            <ConferenceCompacte key={c} conf={c} lignes={classementConference(ligue.equipes, resultats, c)} />
          ))}
          <div className="pn-col" style={{ gap: 18 }}>
            <Panneau titre="Légende">
              <div className="lg-legende">
                <span style={{ background: 'var(--vert)' }} />1 à 6 : qualifiés pour les playoffs
              </div>
              <div className="lg-legende">
                <span style={{ background: 'var(--jaune)' }} />7 à 10 : play-in
              </div>
              <div className="sous-titre" style={{ fontSize: 12 }}>
                Départage : confrontations directes, bilan en conférence, différence de points.
              </div>
            </Panneau>
            <CourseMvp />
          </div>
        </div>
      ) : mode === 'detail' ? (
        <div className="classements-cote">
          <div style={{ display: 'grid', gap: 16 }}>
            {confs.map((c) => (
              <Carte key={c} titre={`Conférence ${c}`}>
                <Tableau lignes={classementConference(ligue.equipes, resultats, c)} zones />
                <p className="sous-titre">
                  1 à 6 : qualifiés pour les playoffs · 7 à 10 : play-in · Départage : confrontations directes, bilan en conférence, différence de points.
                </p>
              </Carte>
            ))}
          </div>
          <Carte titre="Ligue">
            <TableauLigue lignes={classementLigue(ligue.equipes, resultats)} />
          </Carte>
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

/** Conférence en version compacte, comme la maquette : rang, équipe, V, D, %, série. */
function ConferenceCompacte({ conf, lignes }: { conf: Conference; lignes: LigneClassement[] }) {
  const { ligue, aller } = useJeu();
  return (
    <section className="pn pn-plein">
      <div className="lg-titre">{`Conférence ${conf}`}</div>
      <table className="pn-table lg-table">
        <thead>
          <tr>
            <th className="gauche">#</th>
            <th className="gauche">Équipe</th>
            <th>V</th>
            <th>D</th>
            <th>%</th>
            <th>Sér.</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((l) => {
            const mj = l.v + l.d;
            const bord = l.rang === 7 ? 'var(--vert)' : l.rang === 11 ? 'var(--jaune)' : undefined;
            return (
              <tr
                key={l.equipeId}
                className={`cliquable ${l.equipeId === ligue.equipeJoueur ? 'moi' : ''}`}
                style={bord ? ({ '--bord-ligne': bord } as React.CSSProperties) : undefined}
                onClick={() => aller({ page: 'equipe', id: l.equipeId })}
              >
                <td className="gauche sous-titre">{l.rang}</td>
                <td className="gauche lg-equipe">
                  <NomEquipe id={l.equipeId} lien={false} />
                </td>
                <td>{l.v}</td>
                <td>{l.d}</td>
                <td style={{ color: '#c5ccd6' }}>{mj ? l.pct.toFixed(3).replace(/^0/, '') : '–'}</td>
                <td style={{ color: l.serie?.startsWith('V') ? 'var(--vert)' : l.serie ? 'var(--rouge)' : undefined }}>{l.serie || '–'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function CourseMvp() {
  const { ligue, aller } = useJeu();
  const ladder = [...ligue.ladders].reverse().find((l) => l.saison === ligue.saison);
  return (
    <Panneau titre="Course au MVP" style={{ flex: 1 }}>
      {!ladder && <span className="sous-titre">Le premier classement des médias sort après quelques semaines de saison.</span>}
      {ladder?.entrees.slice(0, 5).map((e) => {
        const eq = ligue.equipes.find((x) => x.id === e.equipeId);
        return (
          <div key={e.joueurId} className="lg-mvp">
            <span style={{ color: e.rang === 1 ? 'var(--accent)' : undefined }}>{e.rang}</span>
            <div>
              <NomJoueur id={e.joueurId} />
              <small>
                {eq?.nom} · {f1(e.pts)} pts · {f1(e.reb)} reb · {f1(e.ast)} pd
              </small>
            </div>
          </div>
        );
      })}
      <button className="btn-lien moi-lien" style={{ marginTop: 'auto' }} onClick={() => aller({ page: 'recompenses' })}>
        Toutes les courses aux awards →
      </button>
    </Panneau>
  );
}
