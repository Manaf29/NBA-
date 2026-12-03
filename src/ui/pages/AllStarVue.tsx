import { useState } from 'react';
import { jourAllStar, villeAllStar, voteFans, type AllStar, type LigneAllStar, type MatchExhibition } from '../../moteur/allstar';
import { COMMISSAIRE } from '../../moteur/commissaire';
import { formaterDate, nomSaison } from '../../moteur/saison';
import type { Conference } from '../../moteur/types';
import { Carte, NomEquipe, NomJoueur, useJeu } from '../commun';

const voix = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2).replace('.', ',')} M` : `${Math.round(n / 1000)} k`);

function Box({ titre, lignes }: { titre: string; lignes: LigneAllStar[] }) {
  return (
    <div className="table-defile">
      <table>
        <thead>
          <tr>
            <th className="gauche">{titre}</th>
            <th>Min</th>
            <th>Pts</th>
            <th>Rbd</th>
            <th>Pd</th>
            <th>3P</th>
          </tr>
        </thead>
        <tbody>
          {[...lignes]
            .sort((a, b) => b.pts - a.pts)
            .map((l) => (
              <tr key={l.id}>
                <td className="gauche">
                  <NomJoueur id={l.id} />
                </td>
                <td>{l.min}</td>
                <td>{l.pts}</td>
                <td>{l.reb}</td>
                <td>{l.ast}</td>
                <td>{l.tpm}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

function Exhibition({ titre, m }: { titre: string; m: MatchExhibition }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <Carte titre={titre} actions={<button className="btn" onClick={() => setOuvert(!ouvert)}>{ouvert ? 'Masquer' : 'Feuille de match'}</button>}>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', fontSize: 22, fontWeight: 800, flexWrap: 'wrap' }}>
        <span style={{ opacity: m.scoreA > m.scoreB ? 1 : 0.6 }}>
          {m.nomA} {m.scoreA}
        </span>
        <span>–</span>
        <span style={{ opacity: m.scoreB > m.scoreA ? 1 : 0.6 }}>
          {m.scoreB} {m.nomB}
        </span>
      </div>
      <p>
        🏅 MVP : <NomJoueur id={m.mvp} />
      </p>
      {ouvert && (
        <div className="deux-colonnes">
          <Box titre={m.nomA} lignes={m.boxA} />
          <Box titre={m.nomB} lignes={m.boxB} />
        </div>
      )}
    </Carte>
  );
}

function Selections({ a }: { a: AllStar }) {
  const { ligue } = useJeu();
  return (
    <div className="deux-colonnes">
      {(['Est', 'Ouest'] as Conference[]).map((c) => {
        const s = a.selections[c];
        const ligneJ = (id: string, titulaire: boolean) => (
          <li key={id}>
            <NomJoueur id={id} /> <span className="sous-titre">· {ligue.joueurs[id]?.poste} · <NomEquipe id={ligue.joueurs[id]?.equipeId ?? 'FA'} court lien={false} /></span>
            {titulaire && s.votesFans.find((v) => v.id === id) && <span className="sous-titre"> · {voix(s.votesFans.find((v) => v.id === id)!.voix)} voix</span>}
          </li>
        );
        return (
          <Carte key={c} titre={`All-Stars de l’${c}`}>
            <div className="sous-titre">
              Coach : {s.coach.nom} · <NomEquipe id={s.coach.equipeId} court lien={false} />
            </div>
            <h3>Titulaires (vote des fans)</h3>
            <ul className="liste-simple">{s.titulaires.map((id) => ligneJ(id, true))}</ul>
            <h3>Remplaçants (vote des coachs)</h3>
            <ul className="liste-simple">{s.remplacants.map((id) => ligneJ(id, false))}</ul>
            {s.remplacesBlesses.length > 0 && (
              <>
                <h3>Remplaçants des blessés (choix du commissaire)</h3>
                <ul className="liste-simple">{s.remplacesBlesses.map((id) => ligneJ(id, false))}</ul>
              </>
            )}
          </Carte>
        );
      })}
    </div>
  );
}

export function AllStarVue() {
  const { ligue } = useJeu();
  const editions = [...(ligue.allStar ?? [])].sort((a, b) => b.saison - a.saison);
  const [saison, setSaison] = useState(editions[0]?.saison ?? ligue.saison);
  const a = editions.find((x) => x.saison === saison);
  const avantAllStar = !ligue.allStar?.some((x) => x.saison === ligue.saison) && ligue.phase === 'saison';

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Carte
        titre={a ? `All-Star Weekend ${nomSaison(a.saison)}` : 'All-Star Weekend'}
        actions={
          editions.length > 1 && (
            <select className="btn" value={saison} onChange={(e) => setSaison(Number(e.target.value))}>
              {editions.map((x) => (
                <option key={x.saison} value={x.saison}>
                  {nomSaison(x.saison)}
                </option>
              ))}
            </select>
          )
        }
      >
        {avantAllStar && (
          <p>
            Prochain All-Star Weekend : <strong>{formaterDate(ligue, jourAllStar(ligue))}</strong> à{' '}
            <strong>{ligue.equipes.find((e) => e.id === villeAllStar(ligue, ligue.saison))?.ville}</strong> (ville choisie par le commissaire {COMMISSAIRE}). Titulaires élus par les fans, remplaçants par les
            coachs ; match des rookies, concours à 3 points, concours de dunk et All-Star Game.
          </p>
        )}
        {a?.hote && (
          <p className="sous-titre">
            À {ligue.equipes.find((e) => e.id === a.hote)?.ville}, chez les {ligue.equipes.find((e) => e.id === a.hote)?.nom}.
          </p>
        )}
        {!a && !avantAllStar && <p className="sous-titre">Pas encore d’All-Star Weekend dans cette partie.</p>}
      </Carte>

      {avantAllStar && (
        <div className="deux-colonnes">
          {(['Est', 'Ouest'] as Conference[]).map((c) => (
            <Carte key={c} titre={`Vote des fans : ${c} (résultats provisoires)`}>
              <ol className="liste-simple">
                {voteFans(ligue, c)
                  .slice(0, 10)
                  .map((v) => (
                    <li key={v.id}>
                      <NomJoueur id={v.id} /> <span className="sous-titre">· {voix(v.voix)} voix</span>
                    </li>
                  ))}
              </ol>
            </Carte>
          ))}
        </div>
      )}

      {a && (
        <>
          <Exhibition titre="⭐ All-Star Game" m={a.match} />
          <Selections a={a} />
          <div className="deux-colonnes">
            <Carte titre="🎯 Concours à 3 points">
              {a.troisPoints.tours.map((t, i) => (
                <div key={i}>
                  <h3>{i === 0 ? '1er tour' : 'Finale'}</h3>
                  <ol className="liste-simple">
                    {t.map((x) => (
                      <li key={x.id}>
                        <NomJoueur id={x.id} /> : <strong>{x.score}</strong> pts {i === 1 && x.id === a.troisPoints.vainqueur && '🏆'}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </Carte>
            <Carte titre="🚀 Concours de dunk">
              {a.dunk.tours.map((t, i) => (
                <div key={i}>
                  <h3>{i === 0 ? '1er tour' : 'Finale'}</h3>
                  {t.map((x) => (
                    <div key={x.id} style={{ padding: '4px 0' }}>
                      <NomJoueur id={x.id} /> : <strong>{x.notes.reduce((s, n) => s + n, 0)}</strong> {i === 1 && x.id === a.dunk.vainqueur && '🏆'}
                      <div className="sous-titre">{x.dunks.map((d, k) => `${d} (${x.notes[k]})`).join(' · ')}</div>
                    </div>
                  ))}
                </div>
              ))}
            </Carte>
          </div>
          <Exhibition titre="🌱 Match des rookies" m={a.rookies} />
        </>
      )}
    </div>
  );
}
